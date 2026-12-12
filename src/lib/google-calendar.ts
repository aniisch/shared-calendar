import { RRule } from "rrule";
import type { Event, EventVisibility, GoogleCalendarLink, GoogleEventMap } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isAllowedRecurrenceRule } from "@/lib/recurrence";
import { open, seal } from "@/lib/secret-box";

// Synchronisation avec Google Agenda, dans les deux sens (phase 18).
// - Autorisation séparée de la connexion Google : scope calendar.events +
//   liste des agendas, jeton de rafraîchissement chiffré en base.
// - App → Google : mes événements (privés seulement si demandé, en
//   « privé » côté Google), et ceux partagés par le partenaire si demandé.
// - Google → App : lecture incrémentale (syncToken) de l'agenda choisi.
// - Conflit : la dernière modification gagne (updated Google / updatedAt app).
// Tâche de fond toutes les 2 minutes (GOOGLE_SYNC=off la désactive).

export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "openid",
  "email",
];
const API = "https://www.googleapis.com/calendar/v3";
const DAY = 24 * 60 * 60 * 1000;
const PAST_DAYS = 30; // fenêtre : événements terminés depuis moins de 30 jours, et à venir
const TIMEOUT_MS = 20_000;

export function redirectUri(): string {
  const base = (process.env.AUTH_URL || process.env.NEXTAUTH_URL || "").replace(/\/$/, "");
  return `${base}/api/google/calendar/callback`;
}

export function authorizationUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent", // garantit un jeton de rafraîchissement
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

// ---------------------------------------------------------------------------
// Jetons
// ---------------------------------------------------------------------------

interface TokenResponse { access_token?: string; refresh_token?: string; id_token?: string; scope?: string; error?: string }

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      ...body,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = (await res.json().catch(() => ({}))) as TokenResponse;
  if (!res.ok) throw new GoogleError(res.status, data.error ?? "token");
  return data;
}

/** Code d'autorisation → jeton de rafraîchissement + e-mail du compte Google. */
export async function exchangeCode(code: string) {
  const data = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri() });
  if (!data.refresh_token) throw new Error("Google n'a pas fourni de jeton de rafraîchissement");
  const granted = (data.scope ?? "").split(" ");
  if (!granted.includes(GOOGLE_SCOPES[0])) throw new Error("Accès à l'agenda refusé");
  let email: string | null = null;
  if (data.id_token) {
    try {
      // Reçu directement de Google en HTTPS : pas besoin de vérifier la signature
      const payload = JSON.parse(Buffer.from(data.id_token.split(".")[1], "base64url").toString("utf8"));
      email = typeof payload.email === "string" ? payload.email : null;
    } catch {
      email = null;
    }
  }
  return { refreshTokenEnc: seal(data.refresh_token), email };
}

export async function revokeToken(link: GoogleCalendarLink) {
  try {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(open(link.refreshTokenEnc))}`, {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    // Révocation au mieux : le lien est supprimé de toute façon
  }
}

const accessCache = new Map<string, { token: string; expires: number }>();

async function accessToken(link: GoogleCalendarLink): Promise<string> {
  const cached = accessCache.get(link.id);
  if (cached && cached.expires > Date.now()) return cached.token;
  const data = await tokenRequest({ refresh_token: open(link.refreshTokenEnc), grant_type: "refresh_token" });
  if (!data.access_token) throw new GoogleError(401, "no_access_token");
  accessCache.set(link.id, { token: data.access_token, expires: Date.now() + 50 * 60 * 1000 });
  return data.access_token;
}

// ---------------------------------------------------------------------------
// API Google Agenda
// ---------------------------------------------------------------------------

export class GoogleError extends Error {
  constructor(public status: number, message: string) {
    super(`Google ${status} : ${message}`);
  }
}

async function gapi<T>(link: GoogleCalendarLink, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${await accessToken(link)}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) accessCache.delete(link.id);
    throw new GoogleError(res.status, (data as { error?: { message?: string } }).error?.message ?? res.statusText);
  }
  return data as T;
}

export interface GoogleCalendarItem { id: string; summary: string; primary?: boolean; accessRole: string }

export async function listCalendars(link: GoogleCalendarLink): Promise<GoogleCalendarItem[]> {
  const data = await gapi<{ items?: GoogleCalendarItem[] }>(link, "/users/me/calendarList?minAccessRole=writer&maxResults=250");
  return (data.items ?? []).map(({ id, summary, primary, accessRole }) => ({ id, summary, primary, accessRole }));
}

interface GDate { date?: string; dateTime?: string; timeZone?: string }
interface GEvent {
  id: string; status?: string; etag?: string; updated?: string; summary?: string; description?: string; location?: string;
  start?: GDate; end?: GDate; recurrence?: string[]; recurringEventId?: string; visibility?: string;
  extendedProperties?: { private?: Record<string, string> };
}

// ---------------------------------------------------------------------------
// Conversion app ↔ Google. Journée entière dans l'app : début à minuit,
// fin le dernier jour à 23:59:59.999 (heure de Paris) ; chez Google : dates,
// fin exclusive.
// ---------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, "0");
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function startOfLocalDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function fromLocalDate(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Lignes RRULE seules (Google refuse DTSTART dans recurrence). */
function rruleLines(rule: string | null): string[] | undefined {
  if (!rule) return undefined;
  const lines = rule.split(/\r?\n/).filter((l) => l.startsWith("RRULE:"));
  return lines.length ? lines : undefined;
}

export function toGoogle(event: Event, link: GoogleCalendarLink): Partial<GEvent> {
  const body: Partial<GEvent> = {
    summary: event.title,
    description: event.description ?? "",
    location: event.location ?? "",
    visibility: event.visibility === "PRIVATE" ? "private" : "default",
    extendedProperties: { private: { appEventId: event.id } },
  };
  if (event.isAllDay) {
    const lastDay = startOfLocalDay(event.endDate > event.startDate ? event.endDate : event.startDate);
    body.start = { date: localDate(event.startDate) };
    body.end = { date: localDate(new Date(lastDay.getTime() + DAY + 2 * 60 * 60 * 1000)) }; // +2 h : changement d'heure
  } else {
    body.start = { dateTime: event.startDate.toISOString(), timeZone: event.timezone || "Europe/Paris" };
    body.end = { dateTime: event.endDate.toISOString(), timeZone: event.timezone || "Europe/Paris" };
  }
  const recurrence = event.isRecurring ? rruleLines(event.recurrenceRule) : undefined;
  body.recurrence = recurrence ?? [];
  // Événement du partenaire : marqué pour ne pas être modifié depuis Google
  if (event.ownerId !== link.userId) body.extendedProperties!.private!.partnerCopy = "1";
  return body;
}

interface AppFields {
  title: string; description: string | null; location: string | null; startDate: Date; endDate: Date; isAllDay: boolean;
  isRecurring: boolean; recurrenceRule: string | null;
}

export function fromGoogle(g: GEvent): AppFields | null {
  if (!g.start || !g.end) return null;
  let startDate: Date, endDate: Date, isAllDay: boolean;
  if (g.start.date && g.end.date) {
    isAllDay = true;
    startDate = fromLocalDate(g.start.date);
    const endExclusive = fromLocalDate(g.end.date);
    endDate = new Date(Math.max(startDate.getTime() + DAY, endExclusive.getTime()) - 1);
    endDate = new Date(startOfLocalDay(endDate).getTime() + DAY - 1);
  } else if (g.start.dateTime && g.end.dateTime) {
    isAllDay = false;
    startDate = new Date(g.start.dateTime);
    endDate = new Date(g.end.dateTime);
  } else return null;
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return null;

  let recurrenceRule: string | null = null;
  const line = g.recurrence?.find((l) => l.startsWith("RRULE:"));
  if (line) {
    try {
      const rule = new RRule({ ...RRule.parseString(line.slice(6)), dtstart: startDate }).toString();
      if (isAllowedRecurrenceRule(rule)) recurrenceRule = rule;
    } catch {
      recurrenceRule = null;
    }
  }
  return {
    title: (g.summary || "(Sans titre)").slice(0, 200),
    description: g.description?.slice(0, 5000) || null,
    location: g.location?.slice(0, 500) || null,
    startDate,
    endDate,
    isAllDay,
    isRecurring: recurrenceRule !== null,
    recurrenceRule,
  };
}

function changedFields(event: Event, fields: AppFields) {
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const key of Object.keys(fields) as (keyof AppFields)[]) {
    const before = event[key] instanceof Date ? (event[key] as Date).getTime() : event[key];
    const after = fields[key] instanceof Date ? (fields[key] as Date).getTime() : fields[key];
    if (before !== after) changes[key] = { from: event[key], to: fields[key] };
  }
  return changes;
}

// ---------------------------------------------------------------------------
// Google → App
// ---------------------------------------------------------------------------

async function pull(link: GoogleCalendarLink & { calendarId: string }) {
  const cal = encodeURIComponent(link.calendarId);
  let syncToken = link.syncToken;
  let pageToken: string | undefined;
  let nextSyncToken: string | undefined;
  const items: GEvent[] = [];
  do {
    const params = new URLSearchParams({ maxResults: "250", singleEvents: "false", showDeleted: "true" });
    if (syncToken) params.set("syncToken", syncToken);
    else params.set("timeMin", new Date(Date.now() - PAST_DAYS * DAY).toISOString());
    if (pageToken) params.set("pageToken", pageToken);
    try {
      const page = await gapi<{ items?: GEvent[]; nextPageToken?: string; nextSyncToken?: string }>(link, `/calendars/${cal}/events?${params}`);
      items.push(...(page.items ?? []));
      pageToken = page.nextPageToken;
      nextSyncToken = page.nextSyncToken;
    } catch (error) {
      // Jeton de synchro expiré : relecture complète
      if (error instanceof GoogleError && error.status === 410 && syncToken) {
        syncToken = null;
        pageToken = undefined;
        items.length = 0;
        continue;
      }
      throw error;
    }
  } while (pageToken);

  let created = 0, updated = 0, deleted = 0;
  for (const g of items) {
    if (g.recurringEventId) continue; // occurrence modifiée d'une série : pas gérée
    const appEventId = g.extendedProperties?.private?.appEventId;
    const map = await prisma.googleEventMap.findFirst({
      where: { linkId: link.id, OR: [{ googleEventId: g.id }, ...(appEventId ? [{ eventId: appEventId }] : [])] },
    });

    if (g.status === "cancelled") {
      if (!map) continue;
      const event = await prisma.event.findUnique({ where: { id: map.eventId } });
      if (event && event.ownerId === link.userId) {
        await prisma.event.delete({ where: { id: event.id } });
        deleted++;
        await prisma.googleEventMap.delete({ where: { id: map.id } });
      } else if (event) {
        // Copie d'un événement du partenaire supprimée dans Google : renvoyée au prochain envoi
        await prisma.googleEventMap.delete({ where: { id: map.id } });
      } else {
        await prisma.googleEventMap.delete({ where: { id: map.id } });
      }
      continue;
    }

    const fields = fromGoogle(g);
    if (!fields) continue;

    if (map) {
      if (map.etag && map.etag === g.etag) continue; // notre propre envoi
      const event = await prisma.event.findUnique({ where: { id: map.eventId } });
      if (!event) continue; // supprimé dans l'app : l'envoi supprimera la copie Google
      if (event.ownerId !== link.userId) {
        // Copie du partenaire modifiée dans Google : l'app reste la référence
        await prisma.googleEventMap.update({ where: { id: map.id }, data: { etag: null, syncedAt: new Date(0) } });
        continue;
      }
      const googleUpdated = g.updated ? new Date(g.updated).getTime() : Date.now();
      if (event.updatedAt.getTime() > map.syncedAt.getTime() && event.updatedAt.getTime() > googleUpdated) {
        continue; // modifié des deux côtés, l'app est plus récente : elle gagne à l'envoi
      }
      const changes = changedFields(event, fields);
      if (Object.keys(changes).length === 0) {
        await prisma.googleEventMap.update({ where: { id: map.id }, data: { etag: g.etag ?? null } });
        continue;
      }
      const saved = await prisma.event.update({ where: { id: event.id }, data: fields });
      await prisma.eventHistory.create({
        data: { eventId: event.id, userId: link.userId, action: "UPDATED", changes: JSON.parse(JSON.stringify({ source: "google", ...changes })) },
      });
      await prisma.googleEventMap.update({ where: { id: map.id }, data: { etag: g.etag ?? null, syncedAt: saved.updatedAt } });
      updated++;
      continue;
    }

    if (appEventId) continue; // copie d'un événement supprimé dans l'app : l'envoi la retire
    const event = await prisma.event.create({
      data: { ...fields, ownerId: link.userId, visibility: link.importVisibility as EventVisibility, timezone: "Europe/Paris" },
    });
    await prisma.eventHistory.create({
      data: { eventId: event.id, userId: link.userId, action: "CREATED", changes: { source: "google" } },
    });
    await prisma.googleEventMap.create({
      data: { linkId: link.id, eventId: event.id, googleEventId: g.id, origin: "GOOGLE", etag: g.etag ?? null, syncedAt: event.updatedAt },
    });
    created++;
  }

  await prisma.googleCalendarLink.update({ where: { id: link.id }, data: { syncToken: nextSyncToken ?? syncToken } });
  return { created, updated, deleted };
}

// ---------------------------------------------------------------------------
// App → Google
// ---------------------------------------------------------------------------

async function candidates(link: GoogleCalendarLink, partnerId: string | null) {
  const since = new Date(Date.now() - PAST_DAYS * DAY);
  const recent = { OR: [{ endDate: { gte: since } }, { isRecurring: true }] };
  const own = { ownerId: link.userId, ...(link.exportPrivate ? {} : { visibility: { not: "PRIVATE" as const } }) };
  const partner = link.includePartnerShared && partnerId ? [{ ownerId: partnerId, visibility: "SHARED" as const }] : [];
  return prisma.event.findMany({ where: { AND: [recent, { OR: [own, ...partner] }] } });
}

async function push(link: GoogleCalendarLink & { calendarId: string }, partnerId: string | null) {
  const cal = encodeURIComponent(link.calendarId);
  const events = await candidates(link, partnerId);
  const maps = await prisma.googleEventMap.findMany({ where: { linkId: link.id } });
  const byEvent = new Map(maps.map((m) => [m.eventId, m]));
  const wanted = new Set(events.map((e) => e.id));

  // Les événements venus de Google restent synchronisés même s'ils sont privés
  const extra = maps.filter((m) => m.origin === "GOOGLE" && !wanted.has(m.eventId)).map((m) => m.eventId);
  if (extra.length) {
    for (const e of await prisma.event.findMany({ where: { id: { in: extra }, ownerId: link.userId } })) {
      events.push(e);
      wanted.add(e.id);
    }
  }

  let sent = 0, removed = 0;
  for (const event of events) {
    const map = byEvent.get(event.id);
    if (map && map.syncedAt.getTime() >= event.updatedAt.getTime()) continue;
    const body = JSON.stringify(toGoogle(event, link));
    let saved: GEvent;
    if (map) {
      try {
        saved = await gapi<GEvent>(link, `/calendars/${cal}/events/${encodeURIComponent(map.googleEventId)}`, { method: "PATCH", body });
      } catch (error) {
        if (!(error instanceof GoogleError && (error.status === 404 || error.status === 410))) throw error;
        saved = await gapi<GEvent>(link, `/calendars/${cal}/events`, { method: "POST", body }); // supprimé côté Google : recréé
      }
      await prisma.googleEventMap.update({ where: { id: map.id }, data: { googleEventId: saved.id, etag: saved.etag ?? null, syncedAt: event.updatedAt } });
    } else {
      saved = await gapi<GEvent>(link, `/calendars/${cal}/events`, { method: "POST", body });
      await prisma.googleEventMap.create({
        data: { linkId: link.id, eventId: event.id, googleEventId: saved.id, origin: "APP", etag: saved.etag ?? null, syncedAt: event.updatedAt },
      });
    }
    sent++;
  }

  // Supprimé dans l'app, devenu privé, partenaire délié… : la copie Google disparaît
  for (const map of maps.filter((m: GoogleEventMap) => !wanted.has(m.eventId))) {
    try {
      await gapi(link, `/calendars/${cal}/events/${encodeURIComponent(map.googleEventId)}`, { method: "DELETE" });
    } catch (error) {
      if (!(error instanceof GoogleError && (error.status === 404 || error.status === 410))) throw error;
    }
    await prisma.googleEventMap.delete({ where: { id: map.id } });
    removed++;
  }
  return { sent, removed };
}

// ---------------------------------------------------------------------------
// Synchro d'un compte / de tous
// ---------------------------------------------------------------------------

export async function syncLink(linkId: string) {
  const link = await prisma.googleCalendarLink.findUnique({ where: { id: linkId }, include: { user: { select: { partnerId: true } } } });
  if (!link?.calendarId) return null;
  const ready = link as typeof link & { calendarId: string };
  try {
    const pulled = await pull(ready);
    const fresh = (await prisma.googleCalendarLink.findUnique({ where: { id: linkId } })) as typeof ready;
    const pushed = await push(fresh, link.user.partnerId);
    await prisma.googleCalendarLink.update({ where: { id: linkId }, data: { lastSyncAt: new Date(), lastError: null } });
    return { ...pulled, ...pushed };
  } catch (error) {
    const message = error instanceof GoogleError && error.status === 400 && /invalid_grant/.test(error.message)
      ? "Autorisation Google expirée ou retirée : reconnectez Google Agenda"
      : error instanceof Error ? error.message.slice(0, 300) : "Erreur";
    console.error("[google] synchro :", message);
    await prisma.googleCalendarLink.update({ where: { id: linkId }, data: { lastError: message } });
    throw error;
  }
}

declare global {
  var __googleSyncWorker: NodeJS.Timeout | undefined;
}
const running = new Set<string>();

/** Évite deux synchros simultanées du même compte (bouton + tâche de fond). */
export async function syncLinkOnce(linkId: string) {
  if (running.has(linkId)) return null;
  running.add(linkId);
  try {
    return await syncLink(linkId);
  } finally {
    running.delete(linkId);
  }
}

export function startGoogleSyncWorker() {
  if (process.env.GOOGLE_SYNC === "off" || globalThis.__googleSyncWorker) return;
  const tick = async () => {
    const links = await prisma.googleCalendarLink.findMany({ where: { calendarId: { not: null } }, select: { id: true } });
    for (const { id } of links) await syncLinkOnce(id).catch(() => {});
  };
  globalThis.__googleSyncWorker = setInterval(() => void tick().catch(() => {}), 2 * 60 * 1000);
  globalThis.__googleSyncWorker.unref();
}
