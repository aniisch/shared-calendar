"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck, CalendarPlus, Check, ChevronRight, Clock, ExternalLink, Gift, ListPlus, Lock, MapPin,
  Lightbulb, MessageCircle, Pencil, Plus, RotateCcw, Sparkles, Users, X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Chip, Empty } from "./bits";
import { FieldDialog, type Field, type FormValues } from "./field-dialog";
import { IdeasView } from "./ideas-view";
import {
  BUDGETS, CATEGORIES, MEETING_STATUS, MEETING_TEMPLATE, MEETING_TYPES, SURPRISE_STATUS, TOPIC_PRIORITY, TOPIC_STATUS,
  api, currentMonth, formatDay, fromDateInput, fromDateTimeInput, monthLabel, options, peopleOptions, personName,
  toDateInput, toDateTimeInput, type CoupleInfo,
} from "./shared";

// ---------------------------------------------------------------------------
// Types renvoyés par l'API
// ---------------------------------------------------------------------------

interface AgendaRef { id: string; meetingId: string }
interface PlannedEvent { id: string; startDate: string; isAllDay: boolean }
interface Activity {
  id: string; title: string; category: keyof typeof CATEGORIES | null; budget: keyof typeof BUDGETS | null;
  location: string | null; link: string | null; notes: string | null; doneTogether: boolean;
  plannedEvents: PlannedEvent[]; meetingItems: AgendaRef[];
}
interface Topic {
  id: string; title: string; priority: keyof typeof TOPIC_PRIORITY; status: keyof typeof TOPIC_STATUS;
  discussionDate: string | null; actions: string | null; raisedById: string | null; meetingItems: AgendaRef[];
}
type Outcome = "PENDING" | "PLANNED" | "LATER" | "RESOLVED" | "CONTINUE";
interface MeetingItem {
  id: string; outcome: Outcome; note: string | null; activityId: string | null; topicId: string | null;
  activity: { id: string; title: string; location: string | null } | null;
  topic: { id: string; title: string; priority: keyof typeof TOPIC_PRIORITY } | null;
  event: PlannedEvent | null;
}
interface Meeting {
  id: string; title: string; type: keyof typeof MEETING_TYPES; status: keyof typeof MEETING_STATUS; date: string | null;
  isAllDay: boolean; location: string | null; notes: string | null; organizerId: string | null; items: MeetingItem[];
}
interface Surprise {
  id: string; title: string; month: string; date: string | null; status: keyof typeof SURPRISE_STATUS;
  secretNotes: string | null; activityId: string | null; activity: { title: string } | null; responsibleId: string | null; hidden: boolean;
}

type Tab = "meeting" | "activities" | "topics" | "ideas" | "surprise";
const TABS: { id: Tab; label: string; icon: typeof Plus }[] = [
  { id: "meeting", label: "Réunion", icon: Users },
  { id: "activities", label: "Activités", icon: Sparkles },
  { id: "topics", label: "Discussions", icon: MessageCircle },
  { id: "ideas", label: "Idées", icon: Lightbulb },
  { id: "surprise", label: "Surprise", icon: Gift },
];

// Dialogues : fiche (création / modification), planification, décision
type Dialog =
  | { kind: "activity" | "topic" | "meeting" | "surprise"; id: string | null; initial: FormValues }
  | { kind: "plan"; title: string; activityId: string; itemId?: string; initial: FormValues }
  | { kind: "decision"; title: string; itemId: string; outcome: Outcome; initial: FormValues }
  | { kind: "pick"; meetingId: string; what: "activity" | "topic"; initial: FormValues };

/** Lien reçu par partage : url explicite ou premier lien du texte ; titre = texte restant ou nom du site. */
function sharedLink(search: string): { url: string; title: string } | null {
  const params = new URLSearchParams(search);
  const text = [params.get("title"), params.get("text")].filter(Boolean).join(" ");
  const raw = params.get("url") || text.match(/https?:\/\/\S+/)?.[0];
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const site = url.hostname.replace(/^(www|m|vm)\./, "");
  const name = site.includes("instagram") ? "Instagram" : site.includes("tiktok") ? "TikTok" : site;
  const title = text.replace(raw, "").replace(/\s+/g, " ").trim().slice(0, 150) || `Idée vue sur ${name}`;
  return { url: url.toString().slice(0, 500), title };
}

const str = (v: unknown) => (typeof v === "string" && v !== "" ? v : null);

export function NousView() {
  const [tab, setTab] = useState<Tab>("meeting");
  const [info, setInfo] = useState<CoupleInfo | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [surprises, setSurprises] = useState<Surprise[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [openHistory, setOpenHistory] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const [i, a, t, m, s] = await Promise.all([
        api<CoupleInfo>("/api/nous/context"),
        api<Activity[]>("/api/nous/activities"),
        api<Topic[]>("/api/nous/topics"),
        api<Meeting[]>("/api/nous/meetings"),
        api<Surprise[]>("/api/nous/surprises"),
      ]);
      setInfo(i); setActivities(a); setTopics(t); setMeetings(m); setSurprises(s);
    } catch {
      toast.error("Impossible de charger l'espace Nous");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(reload);
  }, [reload]);

  // Onglet demandé par l'URL (/nous?tab=ideas depuis l'accueil)
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("tab");
    if (wanted && TABS.some((t) => t.id === wanted)) {
      window.history.replaceState(null, "", "/nous");
      queueMicrotask(() => setTab(wanted as Tab));
    }
  }, []);

  // Lien partagé (Raccourci iOS ou partage Android) : /nous?url=…&title=…
  // → ouvre la fiche d'une nouvelle activité préremplie.
  useEffect(() => {
    const shared = sharedLink(window.location.search);
    if (!shared) return;
    window.history.replaceState(null, "", "/nous");
    queueMicrotask(() => {
      setTab("activities");
      setDialog({ kind: "activity", id: null, initial: { title: shared.title, link: shared.url, doneTogether: false } });
    });
  }, []);

  const run = async (action: () => Promise<unknown>, success?: string) => {
    try {
      await action();
      if (success) toast.success(success);
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    }
  };

  const people = peopleOptions(info);

  // Prochaine réunion : la plus proche pas encore close ; les autres = historique
  const openMeetings = meetings
    .filter((m) => m.status !== "DONE")
    .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  const nextMeeting = openMeetings[0] ?? null;
  const history = meetings.filter((m) => m.status === "DONE");

  // ---------------------------------------------------------------------------
  // Formulaires
  // ---------------------------------------------------------------------------
  const dateFields: Field[] = [
    { name: "isAllDay", label: "Journée entière", type: "checkbox" },
    { name: "day", label: "Jour", type: "date" },
    { name: "dateTime", label: "Date et heure", type: "datetime" },
  ];
  const formFields = {
    activity: [
      { name: "title", label: "Activité", type: "text", required: true, placeholder: "Escape game, pique-nique…" },
      { name: "category", label: "Catégorie", type: "select", options: options(CATEGORIES), emptyLabel: "—" },
      { name: "budget", label: "Budget", type: "select", options: options(BUDGETS), emptyLabel: "—" },
      { name: "location", label: "Lieu", type: "text" },
      { name: "link", label: "Lien / réservation", type: "url", placeholder: "https://…" },
      { name: "notes", label: "Notes", type: "textarea" },
      { name: "doneTogether", label: "Déjà faite ensemble", type: "checkbox" },
    ],
    topic: [
      { name: "title", label: "Sujet", type: "text", required: true },
      { name: "priority", label: "Priorité", type: "select", options: options(TOPIC_PRIORITY) },
      { name: "status", label: "Statut", type: "select", options: options(TOPIC_STATUS) },
      { name: "raisedById", label: "Abordé par", type: "select", options: people },
      { name: "actions", label: "Actions décidées", type: "textarea" },
    ],
    meeting: [
      { name: "title", label: "Titre", type: "text", required: true },
      { name: "type", label: "Type", type: "select", options: options(MEETING_TYPES) },
      ...dateFields,
      { name: "location", label: "Lieu", type: "text" },
      { name: "organizerId", label: "Organisée par", type: "select", options: people },
      { name: "notes", label: "Compte-rendu", type: "textarea", rows: 8 },
    ],
    surprise: [
      { name: "month", label: "Mois", type: "month" },
      { name: "responsibleId", label: "Qui prépare", type: "select", options: peopleOptions(info, "👫 À deux (pas de secret)") },
      { name: "date", label: "Date prévue", type: "date" },
      { name: "status", label: "Statut", type: "select", options: options(SURPRISE_STATUS) },
      { name: "activityId", label: "Activité (secrète)", type: "select", options: activities.map((a) => ({ value: a.id, label: a.title })), emptyLabel: "— Pas encore choisie —" },
      { name: "secretNotes", label: "Notes secrètes", type: "textarea", placeholder: "Réservation, idées… invisibles pour l'autre" },
    ],
  } satisfies Record<string, Field[]>;

  const visible = (field: Field, v: FormValues) => {
    if (field.name === "day") return v.isAllDay === true;
    if (field.name === "dateTime") return v.isAllDay !== true;
    return true;
  };
  const planFromValues = (v: FormValues) => ({
    isAllDay: v.isAllDay === true,
    start: v.isAllDay === true ? fromDateInput(str(v.day)) : fromDateTimeInput(str(v.dateTime)),
  });

  const endpoint = { activity: "/api/nous/activities", topic: "/api/nous/topics", meeting: "/api/nous/meetings", surprise: "/api/nous/surprises" };

  const payload = (kind: "activity" | "topic" | "meeting" | "surprise", v: FormValues) => {
    switch (kind) {
      case "activity":
        return { title: v.title, category: str(v.category), budget: str(v.budget), location: str(v.location), link: str(v.link), notes: str(v.notes), doneTogether: v.doneTogether === true };
      case "topic":
        return { title: v.title, priority: v.priority, status: v.status, raisedById: str(v.raisedById), actions: str(v.actions) };
      case "meeting": {
        const { start, isAllDay } = planFromValues(v);
        return { title: v.title, type: v.type, status: v.status === "DONE" ? "DONE" : start ? "PLANNED" : "TO_PLAN", date: start, isAllDay, location: str(v.location), organizerId: str(v.organizerId), notes: str(v.notes) };
      }
      case "surprise":
        return { title: monthLabel(str(v.month) ?? currentMonth()), month: str(v.month) ?? currentMonth(), responsibleId: str(v.responsibleId), date: fromDateInput(str(v.date)), status: v.status, activityId: str(v.activityId), secretNotes: str(v.secretNotes) };
    }
  };

  const submitDialog = async (values: FormValues) => {
    if (!dialog) return;
    switch (dialog.kind) {
      case "plan": {
        const plan = planFromValues(values);
        if (!plan.start) throw new Error("Choisissez une date");
        if (dialog.itemId) await api(`/api/nous/agenda/${dialog.itemId}`, "PUT", { outcome: "PLANNED", plan });
        else await api(`/api/nous/activities/${dialog.activityId}/plan`, "POST", plan);
        toast.success("Ajouté au calendrier commun");
        break;
      }
      case "decision":
        await api(`/api/nous/agenda/${dialog.itemId}`, "PUT", { outcome: dialog.outcome, note: str(values.note) });
        break;
      case "pick": {
        const ids = (values.ids as string[]) ?? [];
        for (const id of ids) {
          await api("/api/nous/agenda", "POST", { meetingId: dialog.meetingId, [dialog.what === "activity" ? "activityId" : "topicId"]: id });
        }
        if (ids.length) toast.success("Ajouté à l'ordre du jour");
        break;
      }
      default: {
        const url = dialog.id ? `${endpoint[dialog.kind]}/${dialog.id}` : endpoint[dialog.kind];
        await api(url, dialog.id ? "PUT" : "POST", payload(dialog.kind, values));
        toast.success(dialog.id ? "Modifié" : "Ajouté");
      }
    }
    await reload();
  };

  const deleteDialog = async () => {
    if (!dialog || !("id" in dialog) || !dialog.id) return;
    await api(`${endpoint[dialog.kind]}/${dialog.id}`, "DELETE");
    toast.success("Supprimé");
    await reload();
  };

  // ---------------------------------------------------------------------------
  // Ouverture des dialogues
  // ---------------------------------------------------------------------------
  const editActivity = (a?: Activity) =>
    setDialog({ kind: "activity", id: a?.id ?? null, initial: a ? {
      title: a.title, category: a.category ?? "", budget: a.budget ?? "", location: a.location ?? "", link: a.link ?? "", notes: a.notes ?? "", doneTogether: a.doneTogether,
    } : { doneTogether: false } });
  const editTopic = (t?: Topic) =>
    setDialog({ kind: "topic", id: t?.id ?? null, initial: t ? {
      title: t.title, priority: t.priority, status: t.status, raisedById: t.raisedById ?? "", actions: t.actions ?? "",
    } : { priority: "TO_PLAN", status: "NOT_YET", raisedById: info?.me?.id ?? "" } });
  const editMeeting = (m?: Meeting) =>
    setDialog({ kind: "meeting", id: m?.id ?? null, initial: m ? {
      title: m.title, type: m.type, status: m.status, isAllDay: m.isAllDay, day: toDateInput(m.date), dateTime: toDateTimeInput(m.date),
      location: m.location ?? "", organizerId: m.organizerId ?? "", notes: m.notes ?? "",
    } : { title: `Réunion de ${monthLabel(currentMonth()).toLowerCase()}`, type: "MONTHLY", isAllDay: false, organizerId: "", notes: MEETING_TEMPLATE } });
  const editSurprise = (s?: Surprise) =>
    setDialog({ kind: "surprise", id: s?.id ?? null, initial: s ? {
      month: s.month, responsibleId: s.responsibleId ?? "", date: toDateInput(s.date), status: s.status, activityId: s.activityId ?? "", secretNotes: s.secretNotes ?? "",
    } : { month: currentMonth(1), responsibleId: info?.nextSurpriseResponsibleId ?? "", status: "NOT_YET" } });
  const planActivity = (activityId: string, title: string, itemId?: string) =>
    setDialog({ kind: "plan", title, activityId, itemId, initial: { isAllDay: false } });

  const addToNextMeeting = (ref: { activityId?: string; topicId?: string }) =>
    run(() => api("/api/nous/agenda", "POST", ref), `Ajouté à l'ordre du jour${nextMeeting ? ` (${nextMeeting.title})` : ""}`);

  const setOutcome = (item: MeetingItem, outcome: Outcome) =>
    run(() => api(`/api/nous/agenda/${item.id}`, "PUT", { outcome, note: item.note }));

  // ---------------------------------------------------------------------------
  // Affichage
  // ---------------------------------------------------------------------------
  const addButton: Record<Tab, { label: string; onClick: () => void }> = {
    meeting: { label: nextMeeting ? "Réunion" : "Préparer", onClick: () => editMeeting() },
    activities: { label: "Activité", onClick: () => editActivity() },
    topics: { label: "Discussion", onClick: () => editTopic() },
    ideas: { label: "Lien", onClick: () => editActivity() },
    surprise: { label: "Surprise", onClick: () => editSurprise() },
  };

  const visibleActivities = activities.filter((a) => (showDone || !a.doneTogether) && (!categoryFilter || a.category === categoryFilter));
  const surpriseThisMonth = surprises.find((s) => s.month === currentMonth(1)) ?? surprises.find((s) => s.month === currentMonth());

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="hidden md:block text-2xl font-bold">Nous</h1>
          <p className="text-sm text-muted-foreground truncate">
            {info?.partner ? `${info.me?.name} & ${info.partner.name}` : "Invitez votre partenaire pour partager cet espace"}
          </p>
        </div>
        <Button onClick={addButton[tab].onClick} className="shrink-0">
          <Plus className="h-4 w-4 mr-1" />
          {addButton[tab].label}
        </Button>
      </div>

      {/* Sous-onglets : sélecteur horizontal qui défile sur mobile */}
      <div className="-mx-3 px-3 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto pb-1" role="tablist">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={cn("shrink-0 flex items-center gap-1.5 h-10 px-4 rounded-full border text-sm transition-colors",
              tab === id ? "bg-primary text-primary-foreground border-primary font-medium" : "bg-card text-muted-foreground hover:bg-muted")}>
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {loading && <p className="text-sm text-muted-foreground py-8 text-center">Chargement…</p>}

      {/* ================= Réunion ================= */}
      {!loading && tab === "meeting" && (
        <div className="space-y-4">
          {!nextMeeting ? (
            <Empty text="Pas de réunion prévue. Préparez la prochaine : vous y passerez en revue vos activités à planifier et vos discussions.">
              <Button onClick={() => editMeeting()}><CalendarPlus className="h-4 w-4 mr-1" />Préparer la prochaine réunion</Button>
            </Empty>
          ) : (
            <Card className="border-primary/40">
              <CardContent className="p-4 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Prochaine réunion</p>
                    <h2 className="text-lg font-semibold">{nextMeeting.title}</h2>
                    <p className="text-sm text-muted-foreground">
                      {nextMeeting.date ? formatDay(nextMeeting.date, !nextMeeting.isAllDay) : "Date à fixer"}
                      {nextMeeting.location && ` · ${nextMeeting.location}`} · {personName(info, nextMeeting.organizerId)}
                    </p>
                  </div>
                  <Button size="icon" variant="ghost" aria-label="Modifier la réunion" onClick={() => editMeeting(nextMeeting)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                </div>

                <AgendaBlock
                  title="🎯 Activités à décider"
                  items={nextMeeting.items.filter((i) => i.activityId)}
                  empty="Ajoutez des activités pour décider ensemble quand les faire."
                  onAdd={() => setDialog({ kind: "pick", meetingId: nextMeeting.id, what: "activity", initial: { ids: [] } })}
                  render={(item) => (
                    <AgendaRow key={item.id} title={item.activity!.title}
                      status={item.outcome === "PLANNED" && item.event ? `📅 ${formatDay(item.event.startDate, !item.event.isAllDay)}` : item.outcome === "LATER" ? "⏭ Plus tard" : null}
                      onRemove={() => run(() => api(`/api/nous/agenda/${item.id}`, "DELETE"))}>
                      <Button size="sm" variant={item.outcome === "PLANNED" ? "secondary" : "default"} onClick={() => planActivity(item.activityId!, item.activity!.title, item.id)}>
                        <CalendarPlus className="h-4 w-4 mr-1" />{item.outcome === "PLANNED" ? "Changer la date" : "Planifier"}
                      </Button>
                      {item.outcome !== "LATER" && item.outcome !== "PLANNED" && (
                        <Button size="sm" variant="outline" onClick={() => setOutcome(item, "LATER")}><Clock className="h-4 w-4 mr-1" />Plus tard</Button>
                      )}
                    </AgendaRow>
                  )}
                />

                <AgendaBlock
                  title="💬 Discussions"
                  items={nextMeeting.items.filter((i) => i.topicId)}
                  empty="Ajoutez les sujets dont vous voulez parler."
                  onAdd={() => setDialog({ kind: "pick", meetingId: nextMeeting.id, what: "topic", initial: { ids: [] } })}
                  render={(item) => (
                    <AgendaRow key={item.id} title={item.topic!.title}
                      subtitle={item.note}
                      status={item.outcome === "RESOLVED" ? "✅ Résolu" : item.outcome === "CONTINUE" ? "🔁 À reprendre" : TOPIC_PRIORITY[item.topic!.priority]}
                      onRemove={() => run(() => api(`/api/nous/agenda/${item.id}`, "DELETE"))}>
                      <Button size="sm" onClick={() => setDialog({ kind: "decision", title: item.topic!.title, itemId: item.id, outcome: "RESOLVED", initial: { note: item.note ?? "" } })}>
                        <Check className="h-4 w-4 mr-1" />Résolu
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "decision", title: item.topic!.title, itemId: item.id, outcome: "CONTINUE", initial: { note: item.note ?? "" } })}>
                        <RotateCcw className="h-4 w-4 mr-1" />À reprendre
                      </Button>
                    </AgendaRow>
                  )}
                />

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button variant="outline" onClick={() => editMeeting(nextMeeting)}><Pencil className="h-4 w-4 mr-1" />Compte-rendu</Button>
                  <Button variant="secondary" onClick={() => {
                    if (window.confirm("Clore la réunion ? Ce qui n'est pas tranché passera à la réunion suivante.")) {
                      run(async () => {
                        const r = await api<{ carried: number }>(`/api/nous/meetings/${nextMeeting.id}/close`, "POST");
                        toast.success(r.carried ? `Réunion close, ${r.carried} point(s) reporté(s) à la suivante` : "Réunion close");
                      });
                    }
                  }}>
                    <CalendarCheck className="h-4 w-4 mr-1" />Clore la réunion
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {history.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground">Réunions passées</h3>
              {history.map((m) => (
                <Card key={m.id}>
                  <CardContent className="p-0">
                    <button className="w-full p-4 flex items-center justify-between gap-2 text-left" onClick={() => setOpenHistory(openHistory === m.id ? null : m.id)}>
                      <span className="min-w-0">
                        <span className="font-medium block">{m.title}</span>
                        <span className="text-sm text-muted-foreground">
                          {formatDay(m.date)} · {m.items.filter((i) => i.outcome === "PLANNED").length} planifiée(s) · {m.items.filter((i) => i.outcome === "RESOLVED").length} résolue(s)
                        </span>
                      </span>
                      <ChevronRight className={cn("h-4 w-4 shrink-0 transition-transform", openHistory === m.id && "rotate-90")} />
                    </button>
                    {openHistory === m.id && (
                      <div className="px-4 pb-4 space-y-2 text-sm">
                        {m.items.map((i) => (
                          <p key={i.id}>
                            {i.activity ? "🎯 " : "💬 "}{i.activity?.title ?? i.topic?.title}
                            <span className="text-muted-foreground"> — {outcomeLabel(i)}</span>
                            {i.note && <span className="block text-muted-foreground pl-5">{i.note}</span>}
                          </p>
                        ))}
                        {m.notes && <p className="whitespace-pre-line text-muted-foreground border-t pt-2">{m.notes}</p>}
                        <Button size="sm" variant="ghost" onClick={() => editMeeting(m)}><Pencil className="h-4 w-4 mr-1" />Modifier</Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= Activités ================= */}
      {!loading && tab === "activities" && (
        <div className="space-y-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {[{ value: null as string | null, label: "Toutes" }, ...options(CATEGORIES)].map((c) => (
              <Chip key={c.label} active={categoryFilter === c.value} onClick={() => setCategoryFilter(c.value)}>{c.label}</Chip>
            ))}
            <Chip active={showDone} onClick={() => setShowDone(!showDone)}>✓ Déjà faites</Chip>
          </div>
          {visibleActivities.length === 0 ? (
            <Empty text="Ajoutez vos envies d'activités : vous les mettrez à l'ordre du jour d'une réunion, ou les planifierez directement." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {visibleActivities.map((a) => {
                const next = a.plannedEvents[0];
                const onAgenda = a.meetingItems.length > 0;
                return (
                  <Card key={a.id} className={cn(a.doneTogether && "opacity-70")}>
                    <CardContent className="p-4 space-y-2">
                      <button className="text-left w-full" onClick={() => editActivity(a)}>
                        <p className="font-medium">{a.doneTogether && "✓ "}{a.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {[a.category && CATEGORIES[a.category], a.budget && BUDGETS[a.budget]].filter(Boolean).join(" · ") || "Sans catégorie"}
                        </p>
                        {a.location && <p className="text-sm text-muted-foreground"><MapPin className="inline h-3.5 w-3.5 mr-1" />{a.location}</p>}
                        {next && <p className="text-sm text-primary mt-1">📅 Prévue {formatDay(next.startDate, !next.isAllDay)}</p>}
                        {onAgenda && <p className="text-sm text-primary mt-1">📋 À l&apos;ordre du jour de la réunion</p>}
                      </button>
                      <div className="flex flex-wrap gap-2">
                        {!onAgenda && !a.doneTogether && (
                          <Button size="sm" variant="outline" onClick={() => addToNextMeeting({ activityId: a.id })}>
                            <ListPlus className="h-4 w-4 mr-1" />Réunion
                          </Button>
                        )}
                        <Button size="sm" variant="outline" onClick={() => planActivity(a.id, a.title)}>
                          <CalendarPlus className="h-4 w-4 mr-1" />Planifier
                        </Button>
                        {!a.doneTogether && !next && a.meetingItems.length === 0 && (
                          <Button size="sm" variant="ghost" onClick={() => run(() => api(`/api/nous/activities/${a.id}`, "PUT", { ...payload("activity", { ...a, doneTogether: true } as unknown as FormValues) }), "Bravo !")}>
                            <Check className="h-4 w-4 mr-1" />Faite
                          </Button>
                        )}
                        {a.link && (
                          <Button size="sm" variant="ghost" asChild>
                            <a href={a.link} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4 mr-1" />Lien</a>
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= Discussions ================= */}
      {!loading && tab === "topics" && (
        topics.length === 0 ? (
          <Empty text="Les sujets importants à aborder, sans pression. Mettez-les à l'ordre du jour de la prochaine réunion." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {[...topics].sort((a, b) => Number(a.status === "RESOLVED") - Number(b.status === "RESOLVED")).map((t) => {
              const onAgenda = t.meetingItems.length > 0;
              return (
                <Card key={t.id} className={cn(t.status === "RESOLVED" && "opacity-70")}>
                  <CardContent className="p-4 space-y-2">
                    <button className="text-left w-full" onClick={() => editTopic(t)}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium">{t.title}</p>
                        <span className="text-xs shrink-0">{TOPIC_PRIORITY[t.priority]}</span>
                      </div>
                      <p className="text-sm text-muted-foreground">{TOPIC_STATUS[t.status]} · {personName(info, t.raisedById)}</p>
                      {t.actions && <p className="text-sm mt-1 line-clamp-2">{t.actions}</p>}
                      {onAgenda && <p className="text-sm text-primary mt-1">📋 À l&apos;ordre du jour de la réunion</p>}
                    </button>
                    {!onAgenda && t.status !== "RESOLVED" && (
                      <Button size="sm" variant="outline" onClick={() => addToNextMeeting({ topicId: t.id })}>
                        <ListPlus className="h-4 w-4 mr-1" />Réunion
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      )}

      {/* ================= Surprise du mois ================= */}
      {!loading && tab === "ideas" && <IdeasView info={info} onActivityAdded={reload} />}

      {!loading && tab === "surprise" && (
        <div className="space-y-3">
          {!surpriseThisMonth && info && (
            <Card className="border-dashed">
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm">
                  <Gift className="inline h-4 w-4 mr-1 text-amber-500" />
                  {monthLabel(currentMonth(1))} : c&apos;est au tour de <b>{personName(info, info.nextSurpriseResponsibleId)}</b> de préparer la surprise.
                </p>
                <Button size="sm" variant="outline" onClick={() => editSurprise()}>Préparer</Button>
              </CardContent>
            </Card>
          )}
          {surprises.length === 0 ? (
            <Empty text="Chaque mois, l'un de vous prépare une activité surprise pour l'autre, à tour de rôle." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {surprises.map((s) => (
                <Card key={s.id}>
                  <CardContent className="p-4">
                    <button className="text-left w-full disabled:cursor-default" disabled={s.hidden} onClick={() => editSurprise(s)}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium">{s.title}</p>
                        <span className="text-xs shrink-0">{SURPRISE_STATUS[s.status]}</span>
                      </div>
                      <p className="text-sm text-muted-foreground">Préparée par {personName(info, s.responsibleId, "vous deux")} · {formatDay(s.date)}</p>
                      <p className="text-sm mt-1">
                        {s.hidden ? (
                          <span className="text-muted-foreground"><Lock className="inline h-3.5 w-3.5 mr-1" />C&apos;est une surprise !</span>
                        ) : (
                          s.activity?.title ?? <span className="text-muted-foreground">Activité pas encore choisie</span>
                        )}
                      </p>
                    </button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= Dialogues ================= */}
      {dialog && (() => {
        const close = (o: boolean) => !o && setDialog(null);
        switch (dialog.kind) {
          case "plan":
            return <FieldDialog open onOpenChange={close} title={`Planifier : ${dialog.title}`} description="Un événement partagé est ajouté à votre calendrier commun, avec rappel."
              fields={dateFields} initial={dialog.initial} visible={visible} submitLabel="Planifier" onSubmit={submitDialog} />;
          case "decision":
            return <FieldDialog open onOpenChange={close} title={dialog.outcome === "RESOLVED" ? `Résolu : ${dialog.title}` : `À reprendre : ${dialog.title}`}
              fields={[{ name: "note", label: "Ce que vous avez décidé", type: "textarea", rows: 4 }]} initial={dialog.initial} submitLabel="Enregistrer" onSubmit={submitDialog} />;
          case "pick": {
            const opts = dialog.what === "activity"
              ? activities.filter((a) => !a.doneTogether && !a.meetingItems.some((r) => r.meetingId === dialog.meetingId)).map((a) => ({ value: a.id, label: a.title }))
              : topics.filter((t) => t.status !== "RESOLVED" && !t.meetingItems.some((r) => r.meetingId === dialog.meetingId)).map((t) => ({ value: t.id, label: `${TOPIC_PRIORITY[t.priority].split(" ")[0]} ${t.title}` }));
            return <FieldDialog open onOpenChange={close} title={dialog.what === "activity" ? "Activités à l'ordre du jour" : "Discussions à l'ordre du jour"}
              fields={[{ name: "ids", label: "Choisir", type: "multi", options: opts, emptyText: dialog.what === "activity" ? "Toutes les activités sont déjà à l'ordre du jour (ou faites)." : "Aucun sujet en attente." }]}
              initial={dialog.initial} submitLabel="Ajouter" onSubmit={submitDialog} />;
          }
          default: {
            const titles = { activity: ["Nouvelle activité", "Modifier l'activité"], topic: ["Nouvelle discussion", "Modifier la discussion"], meeting: ["Préparer une réunion", "Modifier la réunion"], surprise: ["Surprise du mois", "Modifier la surprise"] };
            return <FieldDialog open onOpenChange={close} title={titles[dialog.kind][dialog.id ? 1 : 0]}
              description={dialog.kind === "surprise" ? "L'activité et les notes restent invisibles pour l'autre." : dialog.kind === "meeting" ? "Avec une date, la réunion apparaît dans votre calendrier commun." : undefined}
              fields={formFields[dialog.kind]} initial={dialog.initial} visible={visible}
              submitLabel={dialog.id ? "Enregistrer" : "Ajouter"} onSubmit={submitDialog} onDelete={dialog.id ? deleteDialog : undefined} />;
          }
        }
      })()}
    </div>
  );
}

function outcomeLabel(i: MeetingItem) {
  switch (i.outcome) {
    case "PLANNED": return i.event ? `planifiée ${formatDay(i.event.startDate)}` : "planifiée";
    case "LATER": return "plus tard";
    case "RESOLVED": return "résolue";
    case "CONTINUE": return "à reprendre";
    default: return "pas traitée";
  }
}

function AgendaBlock({ title, items, empty, onAdd, render }: {
  title: string; items: MeetingItem[]; empty: string; onAdd: () => void; render: (item: MeetingItem) => React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium">{title}</h3>
        <Button size="sm" variant="ghost" onClick={onAdd}><Plus className="h-4 w-4 mr-1" />Ajouter</Button>
      </div>
      {items.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : <div className="space-y-2">{items.map(render)}</div>}
    </section>
  );
}

function AgendaRow({ title, subtitle, status, onRemove, children }: {
  title: string; subtitle?: string | null; status?: string | null; onRemove: () => void; children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">{title}</p>
          {status && <p className="text-sm text-muted-foreground">{status}</p>}
          {subtitle && <p className="text-sm mt-1 whitespace-pre-line">{subtitle}</p>}
        </div>
        <button aria-label="Retirer de l'ordre du jour" onClick={onRemove} className="p-1 text-muted-foreground hover:text-foreground shrink-0">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
