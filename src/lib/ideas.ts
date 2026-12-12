import type { ActivityCategory, IdeaSource } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// Idées du moment à Paris (phase 17).
// - Que Faire à Paris : open data de la Ville, JSON sans clé, événements datés.
// - Sortiraparis : flux RSS public (articles, sans date d'événement), filtré par rubrique.
// Le contenu récupéré n'est pas fiable : texte brut uniquement (HTML retiré),
// liens et images limités aux domaines attendus. Pas de scraping Instagram/TikTok.

const QFAP_URL = "https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/que-faire-a-paris-/exports/json";
const SORTIRAPARIS_RSS = "https://www.sortiraparis.com/rss/sortir";
const WINDOW_DAYS = 60; // événements qui commencent dans les 60 prochains jours (ou en cours)
const FETCH_TIMEOUT_MS = 30_000;
const MIN_INTERVAL_MS = 20 * 60 * 60 * 1000; // une récupération par jour suffit
const DAY = 24 * 60 * 60 * 1000;
const USER_AGENT = "CalendrierCouple/1.0 (usage personnel)";

const LINK_HOSTS: Record<IdeaSource, string[]> = {
  QFAP: ["www.paris.fr", "paris.fr"],
  SORTIRAPARIS: ["www.sortiraparis.com", "sortiraparis.com"],
};
// Images affichées directement depuis le CDN de la source. Sortiraparis
// refuse l'affichage hors de son site (401) : pas d'image pour cette source.
const IMAGE_HOSTS: Record<IdeaSource, string[]> = {
  QFAP: ["cdn.paris.fr"],
  SORTIRAPARIS: [],
};

export interface IdeaInput {
  source: IdeaSource;
  externalId: string;
  title: string;
  summary: string | null;
  url: string;
  imageUrl: string | null;
  startDate: Date | null;
  endDate: Date | null;
  place: string | null;
  zipcode: string | null;
  free: boolean | null;
  priceText: string | null;
  tags: string | null;
  category: ActivityCategory | null;
}

// ---------------------------------------------------------------------------
// Nettoyage
// ---------------------------------------------------------------------------

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** HTML → texte brut sur une ligne, tronqué. */
export function toPlainText(html: string | null | undefined, max = 400): string | null {
  if (!html) return null;
  const text = html
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === "#") {
        const code = e[1]?.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : " ";
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** URL https sur l'un des domaines attendus, sinon null. */
export function safeUrl(value: string | null | undefined, hosts: string[]): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || !hosts.includes(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

// ---------------------------------------------------------------------------
// Catégories du couple (🏃 Actif, 🎨 Créatif, 🍽️ Gastro, 🎭 Culture, 🏠 Cozy)
// ---------------------------------------------------------------------------

const QFAP_CATEGORY: [ActivityCategory, string[]][] = [
  ["FOOD", ["Gourmand"]],
  ["ACTIVE", ["Sport", "Balade urbaine", "Nature"]],
  ["CREATIVE", ["Atelier"]],
  ["CULTURE", ["Concert", "Expo", "Théâtre", "Spectacle musical", "Danse", "Art contemporain", "Photo", "Peinture",
    "Humour", "Cirque", "Festival", "Littérature", "Histoire", "Conférence", "Ecrans", "BD", "Street-art", "Sciences"]],
];

export function qfapCategory(tags: string[]): ActivityCategory | null {
  for (const [category, names] of QFAP_CATEGORY) if (tags.some((t) => names.includes(t))) return category;
  return null;
}

// Rubriques Sortiraparis (2 premiers segments du chemin) : catégorie, ou null = écartée
const SORTIRAPARIS_RUBRICS: Record<string, ActivityCategory | "KEEP"> = {
  "hotel-restaurant/restaurant": "FOOD",
  "hotel-restaurant/bar": "FOOD",
  "hotel-restaurant/brunch": "FOOD",
  "arts-culture/exposition": "CULTURE",
  "arts-culture/histoire-patrimoine": "CULTURE",
  "arts-culture/musee": "CULTURE",
  "arts-culture/balades": "ACTIVE",
  "scenes/spectacle": "CULTURE",
  "scenes/theatre": "CULTURE",
  "scenes/concert-musique": "CULTURE",
  "scenes/humour": "CULTURE",
  "loisirs/cinema": "CULTURE",
  "loisirs/sport": "ACTIVE",
  "loisirs/bien-etre": "COZY",
  "loisirs/atelier": "CREATIVE",
  "loisirs/parc-de-loisirs": "ACTIVE",
  "actualites/noel-et-fetes": "KEEP",
  "actualites/salons": "KEEP",
};

// Articles hors sujet (pas des sorties) même dans une rubrique gardée
export const OFF_TOPIC = /jeux? vid[ée]o|\b(ps5|xbox|nintendo|switch 2)\b|id[ée]es? cadeaux?|calendriers? de l.avent/i;

/** Rubrique d'un lien Sortiraparis : catégorie, null (gardée sans catégorie) ou undefined (écartée). */
export function sortiraparisRubric(url: string): ActivityCategory | null | undefined {
  try {
    const [a, b] = new URL(url).pathname.split("/").filter(Boolean);
    const rubric = SORTIRAPARIS_RUBRICS[`${a}/${b}`];
    if (rubric === undefined) return undefined;
    return rubric === "KEEP" ? null : rubric;
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------
// Récupération
// ---------------------------------------------------------------------------

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

interface QfapRecord {
  id?: string | number; title?: string; lead_text?: string; url?: string; cover_url?: string;
  date_start?: string; date_end?: string; address_name?: string; address_zipcode?: string;
  price_type?: string; price_detail?: string; qfap_tags?: string;
}

export async function fetchQfap(): Promise<IdeaInput[]> {
  const params = new URLSearchParams({
    select: "id,title,lead_text,url,cover_url,date_start,date_end,address_name,address_zipcode,price_type,price_detail,qfap_tags",
    where: `date_end >= now() and date_start <= now(days=${WINDOW_DAYS})`,
  });
  const records = JSON.parse(await fetchText(`${QFAP_URL}?${params}`)) as QfapRecord[];
  if (!Array.isArray(records)) throw new Error("Réponse inattendue");
  const out: IdeaInput[] = [];
  for (const r of records) {
    const url = safeUrl(r.url, LINK_HOSTS.QFAP);
    const title = toPlainText(r.title, 200);
    if (!url || !title || r.id == null) continue;
    const tags = (r.qfap_tags ?? "").split(";").map((t) => t.trim()).filter(Boolean);
    out.push({
      source: "QFAP",
      externalId: String(r.id).slice(0, 40),
      title,
      summary: toPlainText(r.lead_text),
      url,
      imageUrl: safeUrl(r.cover_url, IMAGE_HOSTS.QFAP),
      startDate: parseDate(r.date_start),
      endDate: parseDate(r.date_end),
      place: toPlainText(r.address_name, 150),
      zipcode: toPlainText(r.address_zipcode, 10),
      free: r.price_type ? r.price_type.startsWith("gratuit") : null,
      priceText: toPlainText(r.price_detail, 150),
      tags: tags.length ? tags.join(";").slice(0, 300) : null,
      category: qfapCategory(tags),
    });
  }
  return out;
}

function tag(xml: string, name: string): string | null {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1") : null;
}

export async function fetchSortiraparis(): Promise<IdeaInput[]> {
  const xml = await fetchText(SORTIRAPARIS_RSS);
  const out: IdeaInput[] = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const url = safeUrl(toPlainText(tag(item, "link"), 500), LINK_HOSTS.SORTIRAPARIS);
    const title = toPlainText(tag(item, "title"), 200);
    if (!url || !title) continue;
    const category = sortiraparisRubric(url);
    if (category === undefined) continue; // rubrique écartée (jeux vidéo, trafic, shopping…)
    if (OFF_TOPIC.test(title)) continue; // guides cadeaux, jeux vidéo… rangés dans une rubrique gardée
    const id = new URL(url).pathname.match(/\/(\d+)-/)?.[1];
    if (!id) continue;
    out.push({
      source: "SORTIRAPARIS",
      externalId: id,
      title,
      summary: toPlainText(tag(item, "description")),
      url,
      imageUrl: null,
      startDate: null,
      endDate: null,
      place: null,
      zipcode: null,
      free: null,
      priceText: null,
      tags: new URL(url).pathname.split("/").filter(Boolean).slice(0, 2).join(";"),
      category,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Enregistrement : upsert par (source, externalId), puis purge des idées
// passées ou disparues, sauf celles aimées ou devenues des activités.
// ---------------------------------------------------------------------------

async function saveIdeas(ideas: IdeaInput[]) {
  const now = new Date();
  // Par lots dans une transaction : beaucoup plus rapide sous SQLite
  for (let i = 0; i < ideas.length; i += 200) {
    await prisma.$transaction(
      ideas.slice(i, i + 200).map((idea) =>
        prisma.idea.upsert({
          where: { source_externalId: { source: idea.source, externalId: idea.externalId } },
          create: { ...idea, seenAt: now },
          update: { ...idea, seenAt: now },
        }),
      ),
    );
  }
}

// « Disparue » ne vaut que pour une source lue avec succès à l'instant
// (sinon une panne de quelques jours viderait la liste).
async function purgeIdeas(fetched: IdeaSource[]) {
  const now = Date.now();
  const gone = [
    { source: "SORTIRAPARIS" as const, seenAt: { lt: new Date(now - 30 * DAY) } }, // article de plus d'un mois
    { source: "QFAP" as const, seenAt: { lt: new Date(now - 3 * DAY) } }, // retirée de l'open data
  ].filter((c) => fetched.includes(c.source));
  const { count } = await prisma.idea.deleteMany({
    where: {
      reactions: { none: { value: "LIKE" } },
      activities: { none: {} },
      OR: [{ endDate: { lt: new Date(now - 2 * DAY) } }, ...gone], // terminée ou disparue
    },
  });
  return count;
}

const FETCHERS: Record<IdeaSource, () => Promise<IdeaInput[]>> = {
  QFAP: fetchQfap,
  SORTIRAPARIS: fetchSortiraparis,
};

/** Récupère toutes les sources (ou seulement celles pas à jour si force = false). */
export async function refreshIdeas(force = false) {
  const runs = await prisma.ideaSourceRun.findMany();
  const results: { source: IdeaSource; ok: boolean; count: number; error?: string }[] = [];
  for (const source of Object.keys(FETCHERS) as IdeaSource[]) {
    const last = runs.find((r) => r.source === source);
    if (!force && last?.ok && Date.now() - last.lastRunAt.getTime() < MIN_INTERVAL_MS) continue;
    try {
      const ideas = await FETCHERS[source]();
      await saveIdeas(ideas);
      results.push({ source, ok: true, count: ideas.length });
      await prisma.ideaSourceRun.upsert({
        where: { source },
        create: { source, lastRunAt: new Date(), ok: true, count: ideas.length },
        update: { lastRunAt: new Date(), ok: true, count: ideas.length, error: null },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 200) : "Erreur";
      console.error(`[idées] ${source} :`, message);
      results.push({ source, ok: false, count: 0, error: message });
      await prisma.ideaSourceRun.upsert({
        where: { source },
        create: { source, lastRunAt: new Date(), ok: false, error: message },
        update: { lastRunAt: new Date(), ok: false, error: message },
      });
    }
  }
  const purged = await purgeIdeas(results.filter((r) => r.ok).map((r) => r.source));
  return { results, purged };
}

// ---------------------------------------------------------------------------
// Tâche de fond : démarrée par src/instrumentation.ts, vérifie toutes les
// heures si une source a plus de 20 h. IDEAS_FETCH=off la désactive.
// ---------------------------------------------------------------------------

declare global {
  var __ideasWorker: boolean | undefined;
}
let running = false;

export function startIdeasWorker() {
  if (process.env.IDEAS_FETCH === "off" || globalThis.__ideasWorker) return;
  globalThis.__ideasWorker = true;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await refreshIdeas(false);
    } catch (error) {
      console.error("[idées] échec de la récupération :", error);
    } finally {
      running = false;
    }
  };
  setTimeout(tick, 60_000); // laisse le serveur démarrer
  setInterval(tick, 60 * 60 * 1000).unref();
}

/** Évite deux récupérations simultanées (bouton « Rafraîchir » + tâche de fond). */
export async function refreshIdeasNow() {
  if (running) return null;
  running = true;
  try {
    return await refreshIdeas(true);
  } finally {
    running = false;
  }
}
