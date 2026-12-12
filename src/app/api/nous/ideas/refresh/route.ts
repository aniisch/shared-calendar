import { refreshIdeasNow } from "@/lib/ideas";
import { requireCouple, serverError } from "@/lib/nous";
import { rateLimit, tooManyRequests } from "@/lib/security";

// POST /api/nous/ideas/refresh - Relire les sources maintenant (2 fois par heure au plus)
export async function POST() {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    if (!rateLimit(`ideas-refresh:${ctx.userId}`, 2, 60 * 60 * 1000)) return tooManyRequests();
    const result = await refreshIdeasNow();
    if (!result) return Response.json({ error: "Récupération déjà en cours" }, { status: 409 });
    return Response.json(result);
  } catch (error) {
    return serverError("POST /api/nous/ideas/refresh", error);
  }
}
