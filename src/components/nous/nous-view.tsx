"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarHeart, CheckCircle2, Circle, ExternalLink, Gift, Lock, MapPin, MessageCircle, Plus, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { FieldDialog, type Field, type FormValues } from "./field-dialog";
import {
  BUDGETS, CATEGORIES, MEETING_STATUS, MEETING_TEMPLATE, MEETING_TYPES, SURPRISE_STATUS, TOPIC_PRIORITY, TOPIC_STATUS,
  api, currentMonth, formatDay, fromDateInput, fromDateTimeInput, monthLabel, options, peopleOptions, personName,
  toDateInput, toDateTimeInput, type CoupleInfo,
} from "./shared";

// ---------------------------------------------------------------------------
// Types renvoyés par l'API
// ---------------------------------------------------------------------------

interface Activity {
  id: string; title: string; category: keyof typeof CATEGORIES | null; budget: keyof typeof BUDGETS | null;
  location: string | null; link: string | null; notes: string | null; doneTogether: boolean;
}
interface WeeklyPlan {
  id: string; title: string; startDate: string | null; endDate: string | null; isAllDay: boolean; done: boolean;
  notes: string | null; activityId: string | null; activity: Activity | null; responsibleId: string | null; eventId: string | null;
}
interface Surprise {
  id: string; title: string; month: string; date: string | null; status: keyof typeof SURPRISE_STATUS;
  secretNotes: string | null; activityId: string | null; activity: Activity | null; responsibleId: string | null; hidden: boolean;
}
interface Meeting {
  id: string; title: string; type: keyof typeof MEETING_TYPES; status: keyof typeof MEETING_STATUS; date: string | null;
  isAllDay: boolean; location: string | null; notes: string | null; organizerId: string | null;
  topicsDiscussed: { id: string; title: string }[]; topicsResolved: { id: string; title: string }[];
}
interface Topic {
  id: string; title: string; priority: keyof typeof TOPIC_PRIORITY; status: keyof typeof TOPIC_STATUS;
  discussionDate: string | null; actions: string | null; raisedById: string | null;
}

type Tab = "week" | "surprise" | "activities" | "meetings" | "topics";

const TABS: { id: Tab; label: string; icon: typeof Plus }[] = [
  { id: "week", label: "Semaine", icon: CalendarHeart },
  { id: "surprise", label: "Surprise", icon: Gift },
  { id: "activities", label: "Idées", icon: Sparkles },
  { id: "meetings", label: "Réunions", icon: Users },
  { id: "topics", label: "Sujets", icon: MessageCircle },
];

// Dialogue ouvert : quelle section, quelle ligne (null = création), valeurs de départ
interface DialogState {
  kind: Tab;
  id: string | null;
  initial: FormValues;
}

const str = (v: unknown) => (typeof v === "string" && v !== "" ? v : null);

export function NousView() {
  const [tab, setTab] = useState<Tab>("week");
  const [info, setInfo] = useState<CoupleInfo | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [weekly, setWeekly] = useState<WeeklyPlan[]>([]);
  const [surprises, setSurprises] = useState<Surprise[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const [i, a, w, s, m, t] = await Promise.all([
        api<CoupleInfo>("/api/nous/context"),
        api<Activity[]>("/api/nous/activities"),
        api<WeeklyPlan[]>("/api/nous/weekly"),
        api<Surprise[]>("/api/nous/surprises"),
        api<Meeting[]>("/api/nous/meetings"),
        api<Topic[]>("/api/nous/topics"),
      ]);
      setInfo(i); setActivities(a); setWeekly(w); setSurprises(s); setMeetings(m); setTopics(t);
    } catch {
      toast.error("Impossible de charger l'espace Nous");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(reload);
  }, [reload]);

  const people = peopleOptions(info);
  const activityOptions = activities.map((a) => ({ value: a.id, label: `${a.doneTogether ? "✓ " : ""}${a.title}` }));

  // -------------------------------------------------------------------------
  // Champs de chaque formulaire
  // -------------------------------------------------------------------------
  const fields: Record<Tab, Field[]> = {
    activities: [
      { name: "title", label: "Activité", type: "text", required: true, placeholder: "Escape game, pique-nique…" },
      { name: "category", label: "Catégorie", type: "select", options: options(CATEGORIES), emptyLabel: "—" },
      { name: "budget", label: "Budget", type: "select", options: options(BUDGETS), emptyLabel: "—" },
      { name: "location", label: "Lieu", type: "text" },
      { name: "link", label: "Lien / réservation", type: "url", placeholder: "https://…" },
      { name: "notes", label: "Notes", type: "textarea" },
      { name: "doneTogether", label: "Déjà faite ensemble", type: "checkbox" },
    ],
    week: [
      { name: "title", label: "Titre", type: "text", required: true },
      { name: "activityId", label: "Activité", type: "select", options: activityOptions, emptyLabel: "— Choisir dans les idées —" },
      { name: "isAllDay", label: "Journée entière", type: "checkbox" },
      { name: "day", label: "Jour", type: "date" },
      { name: "dateTime", label: "Date et heure", type: "datetime" },
      { name: "responsibleId", label: "Qui organise", type: "select", options: people },
      { name: "notes", label: "Notes", type: "textarea" },
      { name: "done", label: "Fait", type: "checkbox", hint: "L'activité sera cochée « faite ensemble » dans les idées" },
    ],
    surprise: [
      { name: "month", label: "Mois", type: "month" },
      { name: "responsibleId", label: "Qui prépare", type: "select", options: peopleOptions(info, "👫 À deux (pas de secret)") },
      { name: "date", label: "Date prévue", type: "date" },
      { name: "status", label: "Statut", type: "select", options: options(SURPRISE_STATUS) },
      { name: "activityId", label: "Activité (secrète)", type: "select", options: activityOptions, emptyLabel: "— Pas encore choisie —" },
      { name: "secretNotes", label: "Notes secrètes", type: "textarea", placeholder: "Réservation, idées… invisibles pour l'autre" },
    ],
    meetings: [
      { name: "title", label: "Titre", type: "text", required: true },
      { name: "type", label: "Type", type: "select", options: options(MEETING_TYPES) },
      { name: "status", label: "Statut", type: "select", options: options(MEETING_STATUS) },
      { name: "isAllDay", label: "Journée entière (sans heure)", type: "checkbox" },
      { name: "day", label: "Jour", type: "date" },
      { name: "dateTime", label: "Date et heure", type: "datetime" },
      { name: "location", label: "Lieu", type: "text" },
      { name: "organizerId", label: "Organisée par", type: "select", options: people },
      { name: "topicsDiscussedIds", label: "Sujets abordés", type: "multi", options: topics.map((t) => ({ value: t.id, label: t.title })), emptyText: "Aucun sujet (onglet Sujets)" },
      { name: "topicsResolvedIds", label: "Sujets résolus", type: "multi", options: topics.map((t) => ({ value: t.id, label: t.title })), emptyText: "Aucun sujet" },
      { name: "notes", label: "Compte-rendu", type: "textarea", rows: 8 },
    ],
    topics: [
      { name: "title", label: "Sujet", type: "text", required: true },
      { name: "priority", label: "Priorité", type: "select", options: options(TOPIC_PRIORITY) },
      { name: "status", label: "Statut", type: "select", options: options(TOPIC_STATUS) },
      { name: "raisedById", label: "Abordé par", type: "select", options: people },
      { name: "discussionDate", label: "Date de discussion", type: "date" },
      { name: "actions", label: "Actions décidées", type: "textarea" },
    ],
  };

  // -------------------------------------------------------------------------
  // Valeurs du formulaire ↔ données de l'API
  // -------------------------------------------------------------------------
  const toPayload = (kind: Tab, v: FormValues) => {
    const allDayDate = (prefix: "startDate" | "date") =>
      v.isAllDay ? { [prefix]: fromDateInput(str(v.day)) } : { [prefix]: fromDateTimeInput(str(v.dateTime)) };
    switch (kind) {
      case "activities":
        return { title: v.title, category: str(v.category), budget: str(v.budget), location: str(v.location), link: str(v.link), notes: str(v.notes), doneTogether: v.doneTogether === true };
      case "week":
        return { title: v.title, activityId: str(v.activityId), isAllDay: v.isAllDay === true, ...allDayDate("startDate"), endDate: null, responsibleId: str(v.responsibleId), notes: str(v.notes), done: v.done === true };
      case "surprise":
        return { title: monthLabel(str(v.month) ?? currentMonth()), month: str(v.month) ?? currentMonth(), responsibleId: str(v.responsibleId), date: fromDateInput(str(v.date)), status: v.status, activityId: str(v.activityId), secretNotes: str(v.secretNotes) };
      case "meetings":
        return { title: v.title, type: v.type, status: v.status, isAllDay: v.isAllDay === true, ...allDayDate("date"), location: str(v.location), organizerId: str(v.organizerId), notes: str(v.notes), topicsDiscussedIds: v.topicsDiscussedIds ?? [], topicsResolvedIds: v.topicsResolvedIds ?? [] };
      case "topics":
        return { title: v.title, priority: v.priority, status: v.status, raisedById: str(v.raisedById), discussionDate: fromDateInput(str(v.discussionDate)), actions: str(v.actions) };
    }
  };

  const endpoint: Record<Tab, string> = {
    activities: "/api/nous/activities", week: "/api/nous/weekly", surprise: "/api/nous/surprises", meetings: "/api/nous/meetings", topics: "/api/nous/topics",
  };

  const open = (kind: Tab, id: string | null, initial: FormValues) => setDialog({ kind, id, initial });

  const nextMonday = () => {
    const d = new Date();
    d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
    return d;
  };

  const newItem = (kind: Tab, preset: FormValues = {}) => {
    const base: Record<Tab, FormValues> = {
      activities: { doneTogether: false },
      week: { title: `Semaine du ${nextMonday().toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`, isAllDay: true, responsibleId: "" },
      surprise: { month: currentMonth(1), responsibleId: info?.nextSurpriseResponsibleId ?? "", status: "NOT_YET" },
      meetings: { title: `Réunion de ${monthLabel(currentMonth()).toLowerCase()}`, type: "MONTHLY", status: "TO_PLAN", isAllDay: false, organizerId: "", notes: MEETING_TEMPLATE, topicsDiscussedIds: [], topicsResolvedIds: [] },
      topics: { priority: "TO_PLAN", status: "NOT_YET", raisedById: info?.me?.id ?? "" },
    };
    open(kind, null, { ...base[kind], ...preset });
  };

  const save = async (values: FormValues) => {
    if (!dialog) return;
    const url = dialog.id ? `${endpoint[dialog.kind]}/${dialog.id}` : endpoint[dialog.kind];
    await api(url, dialog.id ? "PUT" : "POST", toPayload(dialog.kind, values));
    toast.success(dialog.id ? "Modifié" : "Ajouté");
    await reload();
  };

  const remove = async () => {
    if (!dialog?.id) return;
    await api(`${endpoint[dialog.kind]}/${dialog.id}`, "DELETE");
    toast.success("Supprimé");
    await reload();
  };

  const toggleWeeklyDone = async (plan: WeeklyPlan) => {
    try {
      await api(`/api/nous/weekly/${plan.id}`, "PUT", {
        title: plan.title, activityId: plan.activityId, startDate: plan.startDate, endDate: plan.endDate,
        isAllDay: plan.isAllDay, responsibleId: plan.responsibleId, notes: plan.notes, done: !plan.done,
      });
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    }
  };

  // Champs date : jour seul ou date + heure selon « journée entière »
  const visible = (field: Field, v: FormValues) => {
    if (field.name === "day") return v.isAllDay === true;
    if (field.name === "dateTime") return v.isAllDay !== true;
    return true;
  };

  const dialogTitles: Record<Tab, [string, string]> = {
    activities: ["Nouvelle idée d'activité", "Modifier l'idée"],
    week: ["Planifier une activité", "Modifier le planning"],
    surprise: ["Surprise du mois", "Modifier la surprise"],
    meetings: ["Nouvelle réunion de couple", "Modifier la réunion"],
    topics: ["Nouveau sujet", "Modifier le sujet"],
  };

  // -------------------------------------------------------------------------
  // Affichage
  // -------------------------------------------------------------------------
  const nextSurprise = surprises.find((s) => s.month === currentMonth(1)) ?? surprises.find((s) => s.month === currentMonth());
  const visibleActivities = activities.filter((a) => !categoryFilter || a.category === categoryFilter);
  const addLabels: Record<Tab, string> = { week: "Planifier", surprise: "Surprise", activities: "Idée", meetings: "Réunion", topics: "Sujet" };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold">Nous</h1>
          <p className="text-sm text-muted-foreground truncate">
            {info?.partner ? `${info.me?.name} & ${info.partner.name}` : "Invitez votre partenaire pour partager cet espace"}
          </p>
        </div>
        <Button onClick={() => newItem(tab)} className="shrink-0">
          <Plus className="h-4 w-4 mr-1" />
          {addLabels[tab]}
        </Button>
      </div>

      {/* Onglets : défilent sur mobile */}
      <div className="flex gap-1 overflow-x-auto border rounded-lg p-1" role="tablist">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={cn("flex items-center gap-1.5 shrink-0 px-3 min-h-10 rounded-md text-sm", tab === id ? "bg-secondary font-medium" : "text-muted-foreground hover:bg-muted")}>
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {loading && <p className="text-sm text-muted-foreground py-8 text-center">Chargement…</p>}

      {/* ---------- Semaine ---------- */}
      {!loading && tab === "week" && (
        <List empty="Aucune activité planifiée. Choisissez une idée et une date : elle apparaîtra dans votre calendrier commun.">
          {weekly.map((p) => (
            <Card key={p.id} className={cn(p.done && "opacity-70")}>
              <CardContent className="p-4 flex gap-3 items-start">
                <button aria-label={p.done ? "Marquer à faire" : "Marquer fait"} onClick={() => toggleWeeklyDone(p)} className="mt-0.5 shrink-0">
                  {p.done ? <CheckCircle2 className="h-6 w-6 text-green-600" /> : <Circle className="h-6 w-6 text-muted-foreground" />}
                </button>
                <button className="text-left min-w-0 flex-1" onClick={() => open("week", p.id, {
                  title: p.title, activityId: p.activityId ?? "", isAllDay: p.isAllDay, day: toDateInput(p.startDate), dateTime: toDateTimeInput(p.startDate),
                  responsibleId: p.responsibleId ?? "", notes: p.notes ?? "", done: p.done,
                })}>
                  <p className={cn("font-medium", p.done && "line-through")}>{p.activity?.title ?? p.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {p.activity ? `${p.title} · ` : ""}{formatDay(p.startDate, !p.isAllDay)} · {personName(info, p.responsibleId)}
                  </p>
                  {p.eventId && <p className="text-xs text-primary mt-1">Dans le calendrier commun</p>}
                </button>
              </CardContent>
            </Card>
          ))}
        </List>
      )}

      {/* ---------- Surprise du mois ---------- */}
      {!loading && tab === "surprise" && (
        <div className="space-y-3">
          {!nextSurprise && info && (
            <Card className="border-dashed">
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm">
                  <Gift className="inline h-4 w-4 mr-1 text-amber-500" />
                  {monthLabel(currentMonth(1))} : c&apos;est au tour de <b>{personName(info, info.nextSurpriseResponsibleId)}</b> de préparer la surprise.
                </p>
                <Button size="sm" variant="outline" onClick={() => newItem("surprise")}>Préparer</Button>
              </CardContent>
            </Card>
          )}
          <List empty="Chaque mois, l'un de vous prépare une activité surprise pour l'autre, à tour de rôle.">
            {surprises.map((s) => (
              <Card key={s.id}>
                <CardContent className="p-4">
                  <button className="text-left w-full disabled:cursor-default" disabled={s.hidden}
                    onClick={() => open("surprise", s.id, {
                      month: s.month, responsibleId: s.responsibleId ?? "", date: toDateInput(s.date), status: s.status,
                      activityId: s.activityId ?? "", secretNotes: s.secretNotes ?? "",
                    })}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">{s.title}</p>
                      <span className="text-xs shrink-0">{SURPRISE_STATUS[s.status]}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Préparée par {personName(info, s.responsibleId, "vous deux")} · {formatDay(s.date)}
                    </p>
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
          </List>
        </div>
      )}

      {/* ---------- Idées (activités candidates) ---------- */}
      {!loading && tab === "activities" && (
        <div className="space-y-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {[{ value: null, label: "Toutes" }, ...options(CATEGORIES)].map((c) => (
              <button key={c.label} onClick={() => setCategoryFilter(c.value)}
                className={cn("shrink-0 min-h-9 px-3 rounded-full border text-sm", categoryFilter === c.value ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted")}>
                {c.label}
              </button>
            ))}
          </div>
          <List empty="Ajoutez des idées d'activités à piocher pour vos semaines et vos surprises.">
            {visibleActivities.map((a) => (
              <Card key={a.id} className={cn(a.doneTogether && "opacity-70")}>
                <CardContent className="p-4 space-y-2">
                  <button className="text-left w-full" onClick={() => open("activities", a.id, {
                    title: a.title, category: a.category ?? "", budget: a.budget ?? "", location: a.location ?? "",
                    link: a.link ?? "", notes: a.notes ?? "", doneTogether: a.doneTogether,
                  })}>
                    <p className="font-medium">{a.doneTogether && "✓ "}{a.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {[a.category && CATEGORIES[a.category], a.budget && BUDGETS[a.budget]].filter(Boolean).join(" · ") || "Sans catégorie"}
                    </p>
                    {a.location && <p className="text-sm text-muted-foreground"><MapPin className="inline h-3.5 w-3.5 mr-1" />{a.location}</p>}
                  </button>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => newItem("week", { activityId: a.id })}>
                      <CalendarHeart className="h-4 w-4 mr-1" />Planifier
                    </Button>
                    {a.link && (
                      <Button size="sm" variant="ghost" asChild>
                        <a href={a.link} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4 mr-1" />Lien</a>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </List>
        </div>
      )}

      {/* ---------- Réunions ---------- */}
      {!loading && tab === "meetings" && (
        <List empty="Une réunion par mois pour faire le point : ce qui va bien, ce qui peut s'améliorer, les décisions.">
          {meetings.map((m) => (
            <Card key={m.id}>
              <CardContent className="p-4">
                <button className="text-left w-full" onClick={() => open("meetings", m.id, {
                  title: m.title, type: m.type, status: m.status, isAllDay: m.isAllDay, day: toDateInput(m.date), dateTime: toDateTimeInput(m.date),
                  location: m.location ?? "", organizerId: m.organizerId ?? "", notes: m.notes ?? "",
                  topicsDiscussedIds: m.topicsDiscussed.map((t) => t.id), topicsResolvedIds: m.topicsResolved.map((t) => t.id),
                })}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium">{m.title}</p>
                    <span className="text-xs shrink-0">{MEETING_STATUS[m.status]}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {MEETING_TYPES[m.type]} · {formatDay(m.date, !m.isAllDay)} · {personName(info, m.organizerId)}
                  </p>
                  {m.topicsDiscussed.length > 0 && (
                    <p className="text-sm mt-1">Sujets : {m.topicsDiscussed.map((t) => t.title).join(", ")}</p>
                  )}
                </button>
              </CardContent>
            </Card>
          ))}
        </List>
      )}

      {/* ---------- Sujets ---------- */}
      {!loading && tab === "topics" && (
        <List empty="Un espace pour poser les sujets importants sans pression, et suivre ce qui a été décidé.">
          {topics.map((t) => (
            <Card key={t.id} className={cn(t.status === "RESOLVED" && "opacity-70")}>
              <CardContent className="p-4">
                <button className="text-left w-full" onClick={() => open("topics", t.id, {
                  title: t.title, priority: t.priority, status: t.status, raisedById: t.raisedById ?? "",
                  discussionDate: toDateInput(t.discussionDate), actions: t.actions ?? "",
                })}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium">{t.title}</p>
                    <span className="text-xs shrink-0">{TOPIC_PRIORITY[t.priority]}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {TOPIC_STATUS[t.status]} · {personName(info, t.raisedById)}
                    {t.discussionDate && ` · ${formatDay(t.discussionDate)}`}
                  </p>
                  {t.actions && <p className="text-sm mt-1 line-clamp-2">{t.actions}</p>}
                </button>
              </CardContent>
            </Card>
          ))}
        </List>
      )}

      {dialog && (
        <FieldDialog
          open
          onOpenChange={(o) => !o && setDialog(null)}
          title={dialogTitles[dialog.kind][dialog.id ? 1 : 0]}
          description={dialog.kind === "surprise" ? "L'activité et les notes restent invisibles pour l'autre." : undefined}
          fields={fields[dialog.kind]}
          initial={dialog.initial}
          visible={visible}
          submitLabel={dialog.id ? "Enregistrer" : "Ajouter"}
          onSubmit={save}
          onDelete={dialog.id ? remove : undefined}
        />
      )}
    </div>
  );
}

function List({ children, empty }: { children: React.ReactNode[]; empty: string }) {
  if (children.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-10 px-4 border border-dashed rounded-lg">{empty}</p>;
  }
  return <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
}
