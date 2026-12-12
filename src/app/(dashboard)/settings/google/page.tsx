"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarSync, Loader2, RefreshCw, Unplug } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Link {
  googleEmail: string | null; calendarId: string | null; calendarName: string | null;
  exportPrivate: boolean; includePartnerShared: boolean; importVisibility: "PRIVATE" | "SHARED" | "BUSY_ONLY";
  lastSyncAt: string | null; lastError: string | null; _count: { events: number };
}
interface Status { configured: boolean; link: Link | null }
interface GoogleCalendar { id: string; summary: string; primary?: boolean }

const VISIBILITY = {
  BUSY_ONLY: "« Occupé » pour mon/ma partenaire",
  SHARED: "Visibles par mon/ma partenaire",
  PRIVATE: "Privés (pour moi seul·e)",
} as const;

const MESSAGES: Record<string, [string, "success" | "error"]> = {
  connected: ["Google Agenda connecté : choisissez l'agenda à synchroniser", "success"],
  denied: ["Autorisation refusée sur Google", "error"],
  error: ["La connexion à Google a échoué, réessayez", "error"],
};

async function call<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "Erreur");
  return data as T;
}

export default function GoogleCalendarSettingsPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [calendars, setCalendars] = useState<GoogleCalendar[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await call<Status>("/api/google/calendar");
      setStatus(s);
      if (s.link) setCalendars(await call<GoogleCalendar[]>("/api/google/calendar/calendars").catch(() => null));
    } catch {
      toast.error("Impossible de charger la synchro Google");
    }
  }, []);

  useEffect(() => {
    // Retour de Google : message, puis URL nettoyée
    const result = new URLSearchParams(window.location.search).get("google");
    if (result && MESSAGES[result]) {
      const [text, type] = MESSAGES[result];
      if (type === "success") toast.success(text);
      else toast.error(text);
      window.history.replaceState(null, "", "/settings/google");
    }
    queueMicrotask(load);
  }, [load]);

  const save = async (data: Partial<Pick<Link, "calendarId" | "exportPrivate" | "includePartnerShared" | "importVisibility">>) => {
    setBusy(true);
    try {
      await call("/api/google/calendar", "PUT", data);
      toast.success(data.calendarId ? "Agenda choisi : première synchronisation en cours" : "Réglage enregistré");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  const syncNow = async () => {
    setBusy(true);
    try {
      const r = await call<{ created: number; updated: number; deleted: number; sent: number; removed: number }>("/api/google/calendar/sync", "POST");
      toast.success(`Synchronisé : ${r.created + r.updated + r.deleted} changement(s) reçu(s), ${r.sent + r.removed} envoyé(s)`);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    if (!confirm("Déconnecter Google Agenda ? Les événements déjà copiés restent des deux côtés, mais ne sont plus synchronisés.")) return;
    setBusy(true);
    try {
      await call("/api/google/calendar", "DELETE");
      setCalendars(null);
      toast.success("Google Agenda déconnecté");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  if (!status) {
    return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  const link = status.link;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><CalendarSync className="h-5 w-5" />Google Agenda</CardTitle>
          <CardDescription>
            Synchronisation dans les deux sens avec un de vos agendas Google : vos événements y sont copiés, et ce que vous
            ajoutez ou modifiez dans Google arrive dans l&apos;app (toutes les 2 minutes).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!status.configured ? (
            <p className="text-sm text-muted-foreground">La connexion Google n&apos;est pas configurée sur ce serveur.</p>
          ) : !link ? (
            <Button asChild><a href="/api/google/calendar/connect">Connecter Google Agenda</a></Button>
          ) : (
            <>
              <p className="text-sm">Compte Google : <span className="font-medium">{link.googleEmail ?? "connecté"}</span></p>

              <div className="space-y-2">
                <Label>Agenda synchronisé</Label>
                {calendars ? (
                  <Select value={link.calendarId ?? undefined} onValueChange={(v) => save({ calendarId: v })} disabled={busy}>
                    <SelectTrigger><SelectValue placeholder="Choisir un agenda…" /></SelectTrigger>
                    <SelectContent>
                      {calendars.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.summary}{c.primary ? " (principal)" : ""}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-sm text-destructive">Impossible de lire vos agendas : reconnectez Google Agenda.</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Conseil : créez dans Google un agenda dédié (« Couple ») plutôt que l&apos;agenda principal, sinon tous vos
                  événements Google arrivent aussi dans l&apos;app.
                </p>
              </div>

              {link.calendarId && (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <Label htmlFor="exportPrivate">Envoyer aussi mes événements privés</Label>
                      <p className="text-xs text-muted-foreground">Marqués « privé » dans Google</p>
                    </div>
                    <Switch id="exportPrivate" checked={link.exportPrivate} disabled={busy} onCheckedChange={(v) => save({ exportPrivate: v })} />
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <Label htmlFor="includePartner">Copier les événements partagés de mon/ma partenaire</Label>
                      <p className="text-xs text-muted-foreground">En lecture seule : les modifier dans Google ne change rien dans l&apos;app</p>
                    </div>
                    <Switch id="includePartner" checked={link.includePartnerShared} disabled={busy} onCheckedChange={(v) => save({ includePartnerShared: v })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Événements venus de Google</Label>
                    <Select value={link.importVisibility} onValueChange={(v) => save({ importVisibility: v as Link["importVisibility"] })} disabled={busy}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(VISIBILITY).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="rounded-md border p-3 text-sm space-y-1">
                    <p>{link._count.events} événement(s) synchronisé(s){link.lastSyncAt && ` · dernière synchro ${new Date(link.lastSyncAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}`}</p>
                    {link.lastError && <p className="text-destructive">{link.lastError}</p>}
                  </div>
                </>
              )}

              <div className="flex flex-wrap gap-2">
                {link.calendarId && (
                  <Button variant="outline" onClick={syncNow} disabled={busy}>
                    <RefreshCw className={`h-4 w-4 mr-2 ${busy ? "animate-spin" : ""}`} />Synchroniser maintenant
                  </Button>
                )}
                <Button variant="outline" asChild><a href="/api/google/calendar/connect">Reconnecter</a></Button>
                <Button variant="ghost" onClick={disconnect} disabled={busy}><Unplug className="h-4 w-4 mr-2" />Déconnecter</Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
