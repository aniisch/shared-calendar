import { prisma } from "@/lib/prisma";
import { planSchema } from "@/lib/validators";
import { canAccess, notFound, parseBody, planActivity, requireCouple, serverError } from "@/lib/nous";

// POST /api/nous/activities/[id]/plan - Planifier l'activité à une date libre
// (crée l'événement partagé avec rappels, prévient le partenaire)
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const activity = await prisma.activity.findUnique({ where: { id }, select: { createdById: true } });
    if (!activity || !canAccess(ctx, activity.createdById)) return notFound();
    const plan = await parseBody(request, planSchema);
    if (plan instanceof Response) return plan;
    const eventId = await planActivity(ctx, id, plan);
    return Response.json({ eventId }, { status: 201 });
  } catch (error) {
    return serverError("POST /api/nous/activities/[id]/plan", error);
  }
}
