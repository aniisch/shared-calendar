"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, EyeOff, ExternalLink, Heart, ListPlus, MapPin, RefreshCw, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Chip, Empty } from "./bits";
import { CATEGORIES, api, personName, type CoupleInfo } from "./shared";

// Onglet « Idées » : sorties du moment à Paris, récupérées chaque jour
// (Que Faire à Paris + Sortiraparis). ❤️ pour se les signaler, « Garder »
// pour en faire une activité du couple, « Masquer » pour ne plus la voir.

type Source = "QFAP" | "SORTIRAPARIS";
interface Idea {
  id: string; source: Source; title: string; summary: string | null; url: string; imageUrl: string | null;
  startDate: string | null; endDate: string | null; place: string | null; zipcode: string | null;
  free: boolean | null; priceText: string | null; category: keyof typeof CATEGORIES | null;
  myReaction: "LIKE" | "HIDE" | null; likedBy: string[]; activityId: string | null;
}
interface Run { source: Source; lastRunAt: string; ok: boolean; count: number }
interface IdeasPage { items: Idea[]; total: number; offset: number; pageSize: number; runs: Run[] }

const SOURCES: Record<Source, string> = { QFAP: "Que Faire à Paris", SORTIRAPARIS: "Sortiraparis" };
const WHEN = { all: "Tout", weekend: "Ce week-end", week: "7 jours", month: "Ce mois" } as const;
type When = keyof typeof WHEN;
type View = "all" | "liked" | "hidden";

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

function dateLabel(idea: Idea): string | null {
  if (!idea.startDate || !idea.endDate) return null;
  const start = new Date(idea.startDate);
  const end = new Date(idea.endDate);
  if (start.toDateString() === end.toDateString()) {
    return start.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  }
  return start < new Date() ? `Jusqu'au ${shortDate(idea.endDate)}` : `Du ${shortDate(idea.startDate)} au ${shortDate(idea.endDate)}`;
}

function sinceLabel(runs: Run[]): string {
  const last = runs.filter((r) => r.ok).map((r) => new Date(r.lastRunAt).getTime()).sort((a, b) => b - a)[0];
  if (!last) return "Pas encore récupérées";
  const hours = Math.round((Date.now() - last) / 3_600_000);
  return hours < 1 ? "Mises à jour à l'instant" : hours < 24 ? `Mises à jour il y a ${hours} h` : `Mises à jour il y a ${Math.round(hours / 24)} j`;
}

export function IdeasView({ info, onActivityAdded }: { info: CoupleInfo | null; onActivityAdded: () => void }) {
  const [when, setWhen] = useState<When>("all");
  const [view, setView] = useState<View>("all");
  const [category, setCategory] = useState<string | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [free, setFree] = useState(false);
  const [kids, setKids] = useState(false);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState<IdeasPage | null>(null);
  const [items, setItems] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Recherche : attend la fin de la frappe
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async (offset: number) => {
    const params = new URLSearchParams({ when, view, offset: String(offset) });
    if (category) params.set("category", category);
    if (source) params.set("source", source);
    if (free) params.set("free", "1");
    if (kids) params.set("kids", "1");
    if (q) params.set("q", q);
    try {
      const data = await api<IdeasPage>(`/api/nous/ideas?${params}`);
      setPage(data);
      setItems((prev) => (offset === 0 ? data.items : [...prev, ...data.items]));
    } catch {
      toast.error("Impossible de charger les idées");
    } finally {
      setLoading(false);
    }
  }, [when, view, category, source, free, kids, q]);

  useEffect(() => {
    queueMicrotask(() => load(0));
  }, [load]);

  const patch = (id: string, change: Partial<Idea>) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...change } : i)));

  const react = async (idea: Idea, value: "LIKE" | "HIDE" | null) => {
    try {
      await api(`/api/nous/ideas/${idea.id}/react`, "PUT", { value });
      const me = info?.me?.id;
      const likedBy = idea.likedBy.filter((u) => u !== me).concat(value === "LIKE" && me ? [me] : []);
      // Masquée (ou démasquée dans la vue « Masquées ») : elle sort de la liste
      if (value === "HIDE" || (view === "hidden" && value === null)) setItems((prev) => prev.filter((i) => i.id !== idea.id));
      else if (view === "liked" && likedBy.length === 0) setItems((prev) => prev.filter((i) => i.id !== idea.id));
      else patch(idea.id, { myReaction: value, likedBy });
      if (value === "HIDE") toast("Idée masquée", { action: { label: "Annuler", onClick: () => api(`/api/nous/ideas/${idea.id}/react`, "PUT", { value: null }).then(() => load(0)) } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    }
  };

  const keep = async (idea: Idea) => {
    try {
      const activity = await api<{ id: string }>(`/api/nous/ideas/${idea.id}/activity`, "POST");
      patch(idea.id, { activityId: activity.id });
      toast.success("Ajoutée à vos activités");
      onActivityAdded();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      await api("/api/nous/ideas/refresh", "POST");
      toast.success("Idées mises à jour");
      await load(0);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setRefreshing(false);
    }
  };

  const likedLabel = (idea: Idea) => {
    const names = idea.likedBy.map((id) => (id === info?.me?.id ? "vous" : personName(info, id)));
    return names.length ? `❤️ ${names.join(" et ")}` : null;
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher : jazz, Montmartre, atelier…" className="pl-9" />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {(Object.keys(WHEN) as When[]).map((w) => (
          <Chip key={w} active={when === w} onClick={() => setWhen(when === w ? "all" : w)}>{WHEN[w]}</Chip>
        ))}
        <Chip active={free} onClick={() => setFree(!free)}>Gratuit</Chip>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        <Chip active={category === null} onClick={() => setCategory(null)}>Toutes</Chip>
        {Object.entries(CATEGORIES).map(([value, label]) => (
          <Chip key={value} active={category === value} onClick={() => setCategory(category === value ? null : value)}>{label}</Chip>
        ))}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        <Chip active={view === "liked"} onClick={() => setView(view === "liked" ? "all" : "liked")}>❤️ Coups de cœur</Chip>
        {(Object.keys(SOURCES) as Source[]).map((s) => (
          <Chip key={s} active={source === s} onClick={() => setSource(source === s ? null : s)}>{SOURCES[s]}</Chip>
        ))}
        <Chip active={kids} onClick={() => setKids(!kids)}>Enfants</Chip>
        <Chip active={view === "hidden"} onClick={() => setView(view === "hidden" ? "all" : "hidden")}>Masquées</Chip>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{page ? `${page.total} idée${page.total > 1 ? "s" : ""} · ${sinceLabel(page.runs)}` : "…"}</span>
        <Button size="sm" variant="ghost" onClick={refresh} disabled={refreshing}>
          <RefreshCw className={cn("h-4 w-4 mr-1", refreshing && "animate-spin")} />Rafraîchir
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground py-8 text-center">Chargement…</p>
      ) : items.length === 0 ? (
        <Empty text={view === "liked" ? "Pas encore de coup de cœur : touchez ❤️ sur une idée pour la signaler à l'autre." : view === "hidden" ? "Aucune idée masquée." : "Aucune idée pour ces filtres."} />
      ) : (
        <div className="space-y-2">
          {items.map((idea) => {
            const date = dateLabel(idea);
            const liked = likedLabel(idea);
            return (
              <Card key={idea.id}>
                <CardContent className="p-3 space-y-2">
                  <div className="flex gap-3">
                    {idea.imageUrl && (
                      // Images limitées aux CDN des deux sources (vérifié côté serveur)
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={idea.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer"
                        className="h-20 w-20 rounded-md object-cover shrink-0 bg-muted" />
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <a href={idea.url} target="_blank" rel="noopener noreferrer" className="font-medium leading-snug hover:underline line-clamp-3">
                        {idea.title}
                      </a>
                      {date && <p className="text-sm">📅 {date}</p>}
                      {idea.place && (
                        <p className="text-sm text-muted-foreground flex items-center gap-1 min-w-0">
                          <MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{idea.place}{idea.zipcode && ` · ${idea.zipcode}`}</span>
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {[idea.category && CATEGORIES[idea.category], idea.free ? "Gratuit" : idea.free === false ? "Payant" : null, SOURCES[idea.source]].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </div>
                  {idea.summary && <p className="text-sm text-muted-foreground line-clamp-2">{idea.summary}</p>}
                  {liked && <p className="text-sm">{liked}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant={idea.myReaction === "LIKE" ? "default" : "outline"}
                      aria-pressed={idea.myReaction === "LIKE"} onClick={() => react(idea, idea.myReaction === "LIKE" ? null : "LIKE")}>
                      <Heart className={cn("h-4 w-4 mr-1", idea.myReaction === "LIKE" && "fill-current")} />J&apos;aime
                    </Button>
                    {idea.activityId ? (
                      <Button size="sm" variant="ghost" disabled><Check className="h-4 w-4 mr-1" />Dans vos activités</Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => keep(idea)}><ListPlus className="h-4 w-4 mr-1" />Garder</Button>
                    )}
                    {view === "hidden" ? (
                      <Button size="sm" variant="ghost" onClick={() => react(idea, null)}><RotateCcw className="h-4 w-4 mr-1" />Réafficher</Button>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => react(idea, "HIDE")}><EyeOff className="h-4 w-4 mr-1" />Masquer</Button>
                    )}
                    <Button size="sm" variant="ghost" asChild>
                      <a href={idea.url} target="_blank" rel="noopener noreferrer" aria-label="Ouvrir la source"><ExternalLink className="h-4 w-4" /></a>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {page && items.length < page.total && (
            <Button variant="outline" className="w-full" onClick={() => load(items.length)}>
              Voir plus ({page.total - items.length})
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
