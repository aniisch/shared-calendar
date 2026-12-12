"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { Bell, CalendarDays, ChevronRight, Gift, Heart, ListTodo, MapPin, Plus, Sparkles, Users } from "lucide-react";

import { cn } from "@/lib/utils";
import { STATUS } from "./status";

// Accueil « Aujourd'hui » : chaque bloc résume un onglet et y mène.

interface CalEvent {
  id: string; title: string; startDate: string; endDate: string; isAllDay: boolean; ownerId: string;
  location?: string | null; color?: string | null; category?: { color: string } | null;
}
interface Notif { id: string; title: string; message: string; createdAt: string; event: { id: string } | null; todo: { id: string } | null }
interface Meeting { id: string; title: string; status: string; date: string | null; isAllDay: boolean; items: { outcome: string }[] }
interface Surprise { id: string; month: string; status: string; responsibleId: string | null; hidden: boolean; activity: { title: string } | null; date: string | null }
interface Idea { id: string; title: string; url: string; startDate: string | null; place: string | null; imageUrl: string | null; likedBy: string[] }
interface Todo { id: string; title: string; dueDate: string | null; priority: string; ownerId: string; assigneeId: string | null }
interface Data {
  partner: { name: string | null; currentStatus: string } | null;
  today: CalEvent[]; tomorrow: CalEvent[];
  notifs: Notif[]; unread: number;
  meeting: Meeting | null; surprise: Surprise | null;
  ideas: Idea[]; ideasLiked: boolean;
  todos: Todo[];
  daysLeftInMonth: number;
}

const get = async <T,>(url: string, fallback: T): Promise<T> => {
  try {
    const res = await fetch(url);
    return res.ok ? ((await res.json()) as T) : fallback;
  } catch {
    return fallback;
  }
};

const pad = (n: number) => String(n).padStart(2, "0");
const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const time = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const dayLabel = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) =>
  new Date(iso).toLocaleDateString("fr-FR", opts);
const since = (iso: string) => {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 60) return `il y a ${Math.max(min, 1)} min`;
  if (min < 1440) return `il y a ${Math.round(min / 60)} h`;
  return `il y a ${Math.round(min / 1440)} j`;
};

function Section({ title, icon: Icon, href, action, children }: {
  title: string; icon: typeof Bell; href?: string; action?: string; children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold"><Icon className="h-4 w-4 text-primary" />{title}</h2>
        {href && (
          <Link href={href} className="flex items-center text-sm text-primary">
            {action ?? "Voir"}<ChevronRight className="h-4 w-4" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function HomeView() {
  const { data: session } = useSession();
  const me = session?.user?.id ?? null;
  const firstName = session?.user?.name?.split(" ")[0] ?? "";
  const [data, setData] = useState<Data | null>(null);

  const load = useCallback(async () => {
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 3600 * 1000);
    const [partner, today, tmr, notifs, meetings, surprises, liked, todosMine, todosShared] = await Promise.all([
      get<{ partner: Data["partner"] }>("/api/partner", { partner: null }),
      get<CalEvent[]>(`/api/events?view=day&date=${now.toISOString()}&includePartner=true`, []),
      get<CalEvent[]>(`/api/events?view=day&date=${tomorrow.toISOString()}&includePartner=true`, []),
      get<{ notifications: Notif[]; unreadCount: number }>("/api/notifications?unread=true&limit=4", { notifications: [], unreadCount: 0 }),
      get<Meeting[]>("/api/nous/meetings", []),
      get<Surprise[]>("/api/nous/surprises", []),
      get<{ items: Idea[] }>("/api/nous/ideas?when=weekend&view=liked", { items: [] }),
      get<Todo[]>("/api/todos?filter=active", []),
      get<Todo[]>("/api/todos?filter=active&shared=true", []),
    ]);
    let ideas = liked.items.slice(0, 4);
    const ideasLiked = ideas.length > 0;
    if (!ideasLiked) ideas = (await get<{ items: Idea[] }>("/api/nous/ideas?when=weekend", { items: [] })).items.slice(0, 4);

    const meeting = meetings.filter((m) => m.status !== "DONE")
      .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))[0] ?? null;
    const surprise = surprises.find((s) => s.month === monthKey(now)) ?? null;
    const endOfToday = new Date(now); endOfToday.setHours(23, 59, 59, 999);
    const seen = new Set<string>();
    const todos = [...todosMine, ...todosShared]
      .filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)))
      .filter((t) => t.dueDate && new Date(t.dueDate) <= endOfToday)
      .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

    setData({
      partner: partner.partner,
      today: today.filter((e) => new Date(e.endDate) >= now),
      tomorrow: tmr,
      notifs: notifs.notifications, unread: notifs.unreadCount,
      meeting, surprise, ideas, ideasLiked, todos,
      daysLeftInMonth: Math.max(0, Math.ceil((new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime() - now.getTime()) / 86400000)),
    });
  }, []);

  useEffect(() => {
    queueMicrotask(load);
  }, [load]);

  const markRead = async (ids?: string[]) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ids ? { ids } : { markAllRead: true }),
    }).catch(() => {});
    load();
  };

  const hour = new Date().getHours();
  const hello = hour < 5 ? "Bonne nuit" : hour < 18 ? "Bonjour" : "Bonsoir";
  const partnerName = data?.partner?.name?.split(" ")[0] ?? null;
  const status = data?.partner ? STATUS[data.partner.currentStatus] ?? STATUS.OFFLINE : null;

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div className="pt-1">
        <p className="text-sm text-muted-foreground first-letter:uppercase">{dayLabel(new Date().toISOString())}</p>
        <h1 className="text-2xl font-bold">{hello}{firstName && ` ${firstName}`} 👋</h1>
        {data && (data.partner ? (
          <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <span className={cn("h-2.5 w-2.5 rounded-full", status?.dot)} />
            {partnerName} : {status?.label.toLowerCase()}
          </p>
        ) : (
          <Link href="/settings/partner" className="mt-1 inline-flex items-center gap-1 text-sm text-primary">
            <Heart className="h-4 w-4" />Invitez votre partenaire
          </Link>
        ))}
      </div>

      {!data ? (
        <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-2xl bg-muted animate-pulse" />)}</div>
      ) : (
        <>
          {data.unread > 0 && (
            <Section title={`${data.unread} nouveauté${data.unread > 1 ? "s" : ""}`} icon={Bell}>
              <ul className="space-y-2">
                {data.notifs.map((n) => (
                  <li key={n.id}>
                    <Link href={n.todo ? "/todos" : "/calendar"} onClick={() => markRead([n.id])}
                      className="block rounded-xl bg-primary/5 px-3 py-2 hover:bg-primary/10">
                      <p className="text-sm font-medium">{n.title}</p>
                      <p className="text-sm text-muted-foreground line-clamp-2">{n.message}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{since(n.createdAt)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
              <button onClick={() => markRead()} className="text-sm text-primary">Tout marquer comme lu</button>
            </Section>
          )}

          <Section title="Aujourd'hui" icon={CalendarDays} href="/calendar" action="Agenda">
            <EventList events={data.today} me={me} partnerName={partnerName} empty="Rien de prévu, profitez-en." />
            {data.tomorrow.length > 0 && (
              <div className="pt-2 border-t space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Demain</p>
                <EventList events={data.tomorrow} me={me} partnerName={partnerName} empty="" />
              </div>
            )}
          </Section>

          <Section title="Nous" icon={Heart} href="/nous" action="Ouvrir">
            <div className="grid gap-2 sm:grid-cols-2">
              <Link href="/nous" className="rounded-xl border p-3 hover:bg-muted/60">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5" />Prochaine réunion</p>
                {data.meeting ? (
                  <>
                    <p className="font-medium mt-1">{data.meeting.date ? dayLabel(data.meeting.date, { weekday: "short", day: "numeric", month: "short" }) : "Date à fixer"}</p>
                    <p className="text-sm text-muted-foreground">
                      {(() => { const n = data.meeting.items.filter((i) => i.outcome === "PENDING").length; return n ? `${n} point${n > 1 ? "s" : ""} à l'ordre du jour` : "Ordre du jour vide"; })()}
                    </p>
                  </>
                ) : <p className="font-medium mt-1">À préparer</p>}
              </Link>
              <Link href="/nous" className="rounded-xl border p-3 hover:bg-muted/60">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Gift className="h-3.5 w-3.5" />Surprise du mois</p>
                <SurpriseLine surprise={data.surprise} me={me} partnerName={partnerName} left={data.daysLeftInMonth} />
              </Link>
            </div>
          </Section>

          <Section title={data.ideasLiked ? "Vos coups de cœur ce week-end" : "Ce week-end à Paris"} icon={Sparkles} href="/nous?tab=ideas" action="Plus d'idées">
            {data.ideas.length === 0 ? (
              <p className="text-sm text-muted-foreground">Pas d&apos;idée pour ce week-end pour l&apos;instant.</p>
            ) : (
              <div className="-mx-4 px-4 flex gap-3 overflow-x-auto pb-1 snap-x">
                {data.ideas.map((idea) => (
                  <a key={idea.id} href={idea.url} target="_blank" rel="noopener noreferrer"
                    className="snap-start shrink-0 w-56 rounded-xl border overflow-hidden hover:bg-muted/60">
                    {idea.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={idea.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-24 w-full object-cover bg-muted" />
                    ) : <div className="h-24 bg-gradient-to-br from-primary/20 to-primary/5" />}
                    <div className="p-2.5 space-y-0.5">
                      <p className="text-sm font-medium line-clamp-2">{idea.title}</p>
                      {idea.place && <p className="text-xs text-muted-foreground flex items-center gap-1 truncate"><MapPin className="h-3 w-3 shrink-0" />{idea.place}</p>}
                      {idea.likedBy.length > 0 && <p className="text-xs">❤️ {idea.likedBy.length === 2 ? "vous deux" : idea.likedBy[0] === me ? "vous" : partnerName}</p>}
                    </div>
                  </a>
                ))}
              </div>
            )}
          </Section>

          <Section title="Tâches du jour" icon={ListTodo} href="/todos" action="Tâches">
            {data.todos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune tâche en retard ni pour aujourd&apos;hui.</p>
            ) : (
              <ul className="space-y-1.5">
                {data.todos.slice(0, 5).map((t) => {
                  const late = t.dueDate && new Date(t.dueDate) < new Date(new Date().setHours(0, 0, 0, 0));
                  return (
                    <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{t.title}</span>
                      <span className={cn("shrink-0 text-xs", late ? "text-destructive font-medium" : "text-muted-foreground")}>
                        {late ? "En retard" : "Aujourd'hui"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>

          <Link href="/calendar?new=1" className="flex items-center justify-center gap-2 rounded-2xl border border-dashed p-3 text-sm text-primary hover:bg-primary/5">
            <Plus className="h-4 w-4" />Ajouter un événement
          </Link>
        </>
      )}
    </div>
  );
}

function EventList({ events, me, partnerName, empty }: { events: CalEvent[]; me: string | null; partnerName: string | null; empty: string }) {
  if (events.length === 0) return empty ? <p className="text-sm text-muted-foreground">{empty}</p> : null;
  return (
    <ul className="space-y-2">
      {events.map((e) => {
        const mine = e.ownerId === me;
        return (
          <li key={e.id} className="flex items-stretch gap-3">
            <span className="w-1 rounded-full" style={{ background: e.color || e.category?.color || (mine ? "hsl(var(--primary))" : "hsl(var(--event-partner))") }} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{e.title}</p>
              <p className="text-xs text-muted-foreground">
                {e.isAllDay ? "Toute la journée" : `${time(e.startDate)} – ${time(e.endDate)}`}
                {" · "}{mine ? "moi" : partnerName ?? "partenaire"}
                {e.location && ` · ${e.location}`}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function SurpriseLine({ surprise, me, partnerName, left }: { surprise: Surprise | null; me: string | null; partnerName: string | null; left: number }) {
  if (!surprise) return <p className="font-medium mt-1">Pas encore lancée</p>;
  if (surprise.status === "DONE") return <p className="font-medium mt-1">Faite ✅</p>;
  if (surprise.responsibleId === me) {
    return (
      <>
        <p className="font-medium mt-1">À toi de jouer 🤫</p>
        <p className="text-sm text-muted-foreground">{surprise.activity ? surprise.activity.title : "Activité à choisir"} · {left} j restants</p>
      </>
    );
  }
  if (surprise.hidden) {
    return (
      <>
        <p className="font-medium mt-1">{partnerName ?? "Ton/ta partenaire"} prépare ta surprise</p>
        <p className="text-sm text-muted-foreground">{surprise.date ? `Le ${new Date(surprise.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : "Chut…"}</p>
      </>
    );
  }
  return <p className="font-medium mt-1">À préparer à deux</p>;
}
