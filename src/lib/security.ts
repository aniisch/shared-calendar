import { prisma } from "@/lib/prisma";

// Outils de sécurité côté serveur : limitation de débit, IP client,
// échappement HTML, nettoyage des événements du partenaire.

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

/**
 * Limiteur de débit en mémoire (fenêtre fixe). Suffisant pour une instance
 * unique (PM2, 1 process) et 2 utilisateurs. Retourne true si autorisé.
 */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) {
      for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    }
    return true;
  }

  bucket.count += 1;
  return bucket.count <= limit;
}

/**
 * IP du client. Derrière le tunnel Cloudflare, cf-connecting-ip est posé par
 * Cloudflare ; en accès direct (réseau local) on retombe sur x-forwarded-for.
 */
export function getClientIp(headers: Headers): string {
  return (
    headers.get("cf-connecting-ip") ||
    headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    headers.get("x-real-ip") ||
    "unknown"
  );
}

/** Limites partagées par les routes d'authentification. */
export const AUTH_LIMITS = {
  // Tentatives de connexion par IP et par email
  login: { limit: 10, windowMs: 15 * 60 * 1000 },
  // Routes qui envoient un email (lien magique, mot de passe oublié, inscription)
  email: { limit: 5, windowMs: 15 * 60 * 1000 },
  // Routes qui consomment un jeton (vérification, reset)
  token: { limit: 20, windowMs: 15 * 60 * 1000 },
};

export function tooManyRequests() {
  return Response.json(
    { error: "Trop de tentatives, réessayez dans quelques minutes." },
    { status: 429 }
  );
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Version "Occupé(e)" d'un événement du partenaire : ne garde que les
 * créneaux, rien qui révèle le contenu (titre, lieu, catégorie, couleur…).
 */
export function toBusyOnlyEvent<
  T extends { title: string; description?: string | null; location?: string | null },
>(event: T): T {
  return {
    ...event,
    title: "Occupé(e)",
    description: null,
    location: null,
    category: null,
    categoryId: null,
    color: null,
    reminders: undefined,
    recurrenceRule: null,
    convertedFromTodoId: null,
  };
}

/**
 * Une catégorie ne peut être utilisée que par son propriétaire (ou si c'est
 * une catégorie système). Retourne true si categoryId est vide ou autorisé.
 */
export async function canUseCategory(
  categoryId: string | null | undefined,
  userId: string
): Promise<boolean> {
  if (!categoryId) return true;
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { userId: true, isSystem: true },
  });
  return !!category && (category.userId === userId || (category.isSystem && category.userId === null));
}

export function forbiddenCategory() {
  return Response.json({ error: "Catégorie invalide" }, { status: 400 });
}
