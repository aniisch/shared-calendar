// Libellés, couleurs et conversions de dates de l'espace « Nous ».

export const CATEGORIES = {
  ACTIVE: "🏃 Actif",
  CREATIVE: "🎨 Créatif",
  FOOD: "🍽️ Gastro",
  CULTURE: "🎭 Culture",
  COZY: "🏠 Cozy",
} as const;

export const BUDGETS = {
  FREE: "Gratuit",
  LOW: "< 20 €",
  MEDIUM: "20-50 €",
  HIGH: "50 € +",
} as const;

export const SURPRISE_STATUS = {
  NOT_YET: "⬜ Pas encore",
  PREPARING: "🟡 En préparation",
  DONE: "✅ Fait",
} as const;

export const MEETING_TYPES = { MONTHLY: "📆 Mensuelle", EXCEPTIONAL: "⚡ Exceptionnelle" } as const;
export const MEETING_STATUS = { TO_PLAN: "⬜ À planifier", PLANNED: "📅 Planifiée", DONE: "✅ Faite" } as const;

export const TOPIC_PRIORITY = {
  URGENT: "🔴 Urgent",
  IMPORTANT: "🟠 Important",
  TO_PLAN: "🟡 À planifier",
  DISCUSSED: "🟢 Discuté",
} as const;

export const TOPIC_STATUS = {
  NOT_YET: "⬜ Pas encore",
  PLANNED: "📅 Planifié",
  IN_PROGRESS: "💬 En cours",
  RESOLVED: "✅ Résolu",
} as const;

export const MEETING_TEMPLATE = "🌸 Ce qui va bien\n\n🔧 Ce qui peut s'améliorer\n\n📌 Décisions à prendre\n";

export function options<T extends Record<string, string>>(labels: T) {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}

export interface Person {
  id: string;
  name: string;
}

export interface CoupleInfo {
  me: Person | null;
  partner: Person | null;
  nextSurpriseResponsibleId: string | null;
}

/** Options « Moi / partenaire / Les deux » (valeur "" = les deux). */
export function peopleOptions(info: CoupleInfo | null, bothLabel = "👫 Les deux") {
  const out = [];
  if (info?.me) out.push({ value: info.me.id, label: `🧑 ${info.me.name}` });
  if (info?.partner) out.push({ value: info.partner.id, label: `💗 ${info.partner.name}` });
  out.push({ value: "", label: bothLabel });
  return out;
}

export function personName(info: CoupleInfo | null, id: string | null | undefined, bothLabel = "Les deux") {
  if (!id) return bothLabel;
  if (info?.me?.id === id) return info.me.name;
  if (info?.partner?.id === id) return info.partner.name;
  return "Ancien partenaire";
}

// --- Dates : les champs <input> travaillent en texte local, l'API en ISO ---

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateInput(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toDateTimeInput(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return `${toDateInput(iso)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "AAAA-MM-JJ" → Date à minuit local (et non UTC). */
export function fromDateInput(value: string | null | undefined): string | null {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d).toISOString();
}

export function fromDateTimeInput(value: string | null | undefined): string | null {
  return value ? new Date(value).toISOString() : null;
}

export function currentMonth(offset = 0): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const label = new Date(y, m - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatDay(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "Pas de date";
  const d = new Date(iso);
  return d.toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(withTime && { hour: "2-digit", minute: "2-digit" }),
  });
}

export async function api<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((data as { error?: string }).error || "Erreur");
  return data as T;
}
