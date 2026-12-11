import { prisma } from "@/lib/prisma";
import { notifyEventCreated } from "@/lib/notifications";
import { auth } from "@/lib/auth";
import type { ZodType } from "zod";

// Logique serveur de l'espace « Nous ».
// Tout y est partagé entre les deux partenaires : une ligne est visible et
// modifiable par son créateur et par son partenaire actuel.

export interface CoupleContext {
  userId: string;
  userName: string | null;
  partnerId: string | null;
  ids: string[]; // [moi] ou [moi, partenaire]
}

export function coupleContext(user: { id: string; name: string | null; partnerId: string | null }): CoupleContext {
  return {
    userId: user.id,
    userName: user.name,
    partnerId: user.partnerId,
    ids: user.partnerId ? [user.id, user.partnerId] : [user.id],
  };
}

/** Une personne désignée (responsable, organisateur…) doit être l'un des deux, ou null (= les deux). */
export function isCouplePerson(ctx: CoupleContext, id: string | null | undefined): boolean {
  return id == null || ctx.ids.includes(id);
}

export function canAccess(ctx: CoupleContext, createdById: string): boolean {
  return ctx.ids.includes(createdById);
}

// ---------------------------------------------------------------------------
// Surprise du mois : l'activité et les notes restent secrètes pour celui qui
// ne la prépare pas (responsable null = préparée à deux, rien de caché).
// ---------------------------------------------------------------------------

export function isSurpriseHiddenFor(ctx: CoupleContext, surprise: { responsibleId: string | null }): boolean {
  return surprise.responsibleId !== null && surprise.responsibleId !== ctx.userId;
}

export function maskSurprise<T extends { responsibleId: string | null }>(ctx: CoupleContext, surprise: T) {
  if (!isSurpriseHiddenFor(ctx, surprise)) return { ...surprise, hidden: false };
  return { ...surprise, activityId: null, activity: null, secretNotes: null, hidden: true };
}

// ---------------------------------------------------------------------------
// Synchronisation avec le calendrier : une ligne datée crée (ou met à jour)
// un événement partagé, visible des deux, avec un rappel ; sans date, il est
// supprimé. Remplace le workflow n8n « Couple » (Notion → Google Calendar).
// ---------------------------------------------------------------------------

const DAY = 24 * 60 * 60 * 1000;
// Rappels : journée entière → la veille à 9 h (15 h avant minuit) ;
// avec heure → 1 h avant et la veille.
const ALL_DAY_REMINDERS = [15 * 60];
const TIMED_REMINDERS = [60, 1440];

interface EventSpec {
  ownerId: string;
  title: string;
  description?: string | null;
  location?: string | null;
  start: Date;
  end?: Date | null;
  isAllDay: boolean;
  color: string;
}

function startOfLocalDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

async function upsertLinkedEvent(currentEventId: string | null, spec: EventSpec | null, ctx: CoupleContext) {
  if (!spec) {
    if (currentEventId) await prisma.event.delete({ where: { id: currentEventId } }).catch(() => {});
    return null;
  }

  const start = spec.isAllDay ? startOfLocalDay(spec.start) : spec.start;
  let end = spec.end && spec.end > spec.start ? spec.end : null;
  if (spec.isAllDay) {
    const lastDay = startOfLocalDay(end ?? spec.start);
    end = new Date(lastDay.getTime() + DAY - 1);
  } else if (!end) {
    end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  }

  const data = {
    title: spec.title.slice(0, 100),
    description: spec.description ?? null,
    location: spec.location ?? null,
    startDate: start,
    endDate: end,
    isAllDay: spec.isAllDay,
    visibility: "SHARED" as const,
    status: "BUSY" as const,
    color: spec.color,
  };
  const reminders = (spec.isAllDay ? ALL_DAY_REMINDERS : TIMED_REMINDERS).map((time) => ({ time }));

  if (currentEventId) {
    const existing = await prisma.event.findUnique({ where: { id: currentEventId }, select: { startDate: true, isAllDay: true } });
    if (existing) {
      const moved = existing.startDate.getTime() !== start.getTime() || existing.isAllDay !== spec.isAllDay;
      await prisma.event.update({
        where: { id: currentEventId },
        data: {
          ...data,
          // Date déplacée : rappels recréés (les envois passés repartent pour la nouvelle date)
          ...(moved && { reminders: { deleteMany: {}, create: reminders } }),
        },
      });
      return currentEventId;
    }
  }

  const event = await prisma.event.create({
    data: { ...data, ownerId: spec.ownerId, reminders: { create: reminders } },
  });

  // Prévenir l'autre (cloche + notification sur ses appareils)
  const other = ctx.ids.find((id) => id !== ctx.userId);
  if (other) await notifyEventCreated(other, data.title, event.id, ctx.userName || "Votre partenaire");

  return event.id;
}

async function personName(id: string | null): Promise<string> {
  if (!id) return "vous deux";
  const user = await prisma.user.findUnique({ where: { id }, select: { firstName: true, name: true } });
  return user?.firstName || user?.name || "votre partenaire";
}

/**
 * Planifie une activité : crée (ou déplace) l'événement partagé qui la
 * représente dans le calendrier, à la date choisie librement.
 */
export async function planActivity(
  ctx: CoupleContext,
  activityId: string,
  plan: { start: Date; isAllDay: boolean },
  currentEventId: string | null = null
): Promise<string | null> {
  const activity = await prisma.activity.findUnique({ where: { id: activityId } });
  if (!activity) return null;
  const eventId = await upsertLinkedEvent(
    currentEventId,
    {
      ownerId: ctx.userId,
      title: `💗 ${activity.title}`,
      description: [activity.notes, activity.link].filter(Boolean).join("\n\n") || null,
      location: activity.location,
      start: plan.start,
      isAllDay: plan.isAllDay,
      color: "#ec4899",
    },
    ctx
  );
  if (eventId) await prisma.event.update({ where: { id: eventId }, data: { activityId } });
  return eventId;
}

export async function syncSurpriseEvent(id: string, ctx: CoupleContext) {
  const surprise = await prisma.monthlySurprise.findUnique({ where: { id } });
  if (!surprise) return;
  // Comme n8n : le titre ne révèle pas l'activité, seulement qui la prépare
  const spec: EventSpec | null = surprise.date
    ? {
        ownerId: surprise.createdById,
        title: `🌟 ${surprise.title} — préparée par ${await personName(surprise.responsibleId)}`,
        description: "Activité importante du mois : surprise !",
        start: surprise.date,
        isAllDay: true,
        color: "#f59e0b",
      }
    : null;
  const eventId = await upsertLinkedEvent(surprise.eventId, spec, ctx);
  if (eventId !== surprise.eventId) await prisma.monthlySurprise.update({ where: { id }, data: { eventId } });
}

export async function syncMeetingEvent(id: string, ctx: CoupleContext) {
  const meeting = await prisma.coupleMeeting.findUnique({ where: { id } });
  if (!meeting) return;
  const spec: EventSpec | null =
    meeting.date && meeting.status !== "TO_PLAN"
      ? {
          ownerId: meeting.createdById,
          title: `📆 ${meeting.title}`,
          description: "Réunion de couple\n\n🌸 Ce qui va bien\n🔧 Ce qui peut s'améliorer\n📌 Décisions à prendre",
          location: meeting.location,
          start: meeting.date,
          isAllDay: meeting.isAllDay,
          color: "#8b5cf6",
        }
      : null;
  const eventId = await upsertLinkedEvent(meeting.eventId, spec, ctx);
  if (eventId !== meeting.eventId) await prisma.coupleMeeting.update({ where: { id }, data: { eventId } });
}

/** Supprime l'événement lié (à appeler avant de supprimer la ligne). */
export async function deleteLinkedEvent(eventId: string | null) {
  if (eventId) await prisma.event.delete({ where: { id: eventId } }).catch(() => {});
}

/** Une activité faite ensemble est cochée « faite » dans la liste des candidates. */
export async function markActivityDone(activityId: string | null) {
  if (activityId) await prisma.activity.update({ where: { id: activityId }, data: { doneTogether: true } }).catch(() => {});
}

// ---------------------------------------------------------------------------
// Réunion de couple : ordre du jour (activités à décider + discussions)
// ---------------------------------------------------------------------------

function monthTitle(offset: number) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return `Réunion de ${d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}`;
}

/** Prochaine réunion pas encore close (la plus proche), créée au besoin. */
export async function nextOpenMeeting(ctx: CoupleContext, excludeId?: string) {
  const open = await prisma.coupleMeeting.findFirst({
    where: { createdById: { in: ctx.ids }, status: { not: "DONE" }, ...(excludeId && { id: { not: excludeId } }) },
    orderBy: [{ date: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
  });
  if (open) return open;
  return prisma.coupleMeeting.create({
    data: { title: monthTitle(excludeId ? 1 : 0), type: "MONTHLY", status: "TO_PLAN", createdById: ctx.userId },
  });
}

/** Ajoute une activité ou une discussion à l'ordre du jour (sans doublon). */
export async function addToAgenda(meetingId: string, ref: { activityId?: string | null; topicId?: string | null }) {
  const position = await prisma.meetingItem.count({ where: { meetingId } });
  if (ref.activityId) {
    return prisma.meetingItem.upsert({
      where: { meetingId_activityId: { meetingId, activityId: ref.activityId } },
      create: { meetingId, activityId: ref.activityId, position },
      update: {},
    });
  }
  return prisma.meetingItem.upsert({
    where: { meetingId_topicId: { meetingId, topicId: ref.topicId! } },
    create: { meetingId, topicId: ref.topicId!, position },
    update: {},
  });
}

/**
 * Clôt une réunion : ce qui n'a pas été tranché (à traiter, plus tard, à
 * reprendre) passe à l'ordre du jour de la réunion suivante.
 */
export async function closeMeeting(ctx: CoupleContext, meetingId: string) {
  await prisma.coupleMeeting.update({ where: { id: meetingId }, data: { status: "DONE" } });
  const leftovers = await prisma.meetingItem.findMany({
    where: { meetingId, outcome: { in: ["PENDING", "LATER", "CONTINUE"] } },
    orderBy: { position: "asc" },
  });
  const next = await nextOpenMeeting(ctx, meetingId);
  for (const item of leftovers) {
    await addToAgenda(next.id, { activityId: item.activityId, topicId: item.topicId });
  }
  return { nextMeetingId: next.id, carried: leftovers.length };
}

/**
 * Tour de rôle de la surprise : celui qui n'a pas préparé la dernière.
 * Retourne l'id du partenaire concerné (ou null si pas de partenaire).
 */
export async function nextSurpriseResponsible(ctx: CoupleContext): Promise<string | null> {
  if (!ctx.partnerId) return ctx.userId;
  const last = await prisma.monthlySurprise.findFirst({
    where: { createdById: { in: ctx.ids }, responsibleId: { in: ctx.ids } },
    orderBy: { month: "desc" },
    select: { responsibleId: true },
  });
  if (!last?.responsibleId) return ctx.userId;
  return last.responsibleId === ctx.userId ? ctx.partnerId : ctx.userId;
}

// ---------------------------------------------------------------------------
// Aides pour les routes API
// ---------------------------------------------------------------------------

export async function requireCouple(): Promise<CoupleContext | Response> {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Non autorisé" }, { status: 401 });
  return coupleContext({ id: session.user.id, name: session.user.name, partnerId: session.user.partnerId });
}

export async function parseBody<T>(request: Request, schema: ZodType<T>): Promise<T | Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON invalide" }, { status: 400 });
  }
  const result = schema.safeParse(body);
  if (!result.success) return Response.json({ error: result.error.issues[0].message }, { status: 400 });
  return result.data;
}

export const notFound = () => Response.json({ error: "Introuvable" }, { status: 404 });
export const badPerson = () => Response.json({ error: "La personne doit être vous ou votre partenaire" }, { status: 400 });
export const serverError = (where: string, error: unknown) => {
  console.error(`Erreur ${where}:`, error);
  return Response.json({ error: "Erreur serveur" }, { status: 500 });
};

/** L'activité choisie doit appartenir au couple. */
export async function isCoupleActivity(ctx: CoupleContext, activityId: string | null | undefined) {
  if (!activityId) return true;
  const a = await prisma.activity.findUnique({ where: { id: activityId }, select: { createdById: true } });
  return !!a && canAccess(ctx, a.createdById);
}
