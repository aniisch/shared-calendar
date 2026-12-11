import { prisma } from "@/lib/prisma";
import { weeklyPlanSchema } from "@/lib/validators";
import { badPerson, canAccess, deleteLinkedEvent, isCoupleActivity, isCouplePerson, markActivityDone, notFound, parseBody, requireCouple, serverError, syncWeeklyPlanEvent } from "@/lib/nous";

type Params = { params: Promise<{ id: string }> };

// PUT /api/nous/weekly/[id]
export async function PUT(request: Request, { params }: Params) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const existing = await prisma.weeklyPlan.findUnique({ where: { id }, select: { createdById: true } });
    if (!existing || !canAccess(ctx, existing.createdById)) return notFound();
    const data = await parseBody(request, weeklyPlanSchema);
    if (data instanceof Response) return data;
    if (!isCouplePerson(ctx, data.responsibleId)) return badPerson();
    if (!(await isCoupleActivity(ctx, data.activityId))) return notFound();

    const plan = await prisma.weeklyPlan.update({ where: { id }, data });
    await syncWeeklyPlanEvent(id, ctx);
    if (plan.done) await markActivityDone(plan.activityId);
    return Response.json(await prisma.weeklyPlan.findUnique({ where: { id }, include: { activity: true } }));
  } catch (error) {
    return serverError("PUT /api/nous/weekly/[id]", error);
  }
}

// DELETE /api/nous/weekly/[id] - Supprime aussi l'événement du calendrier
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const existing = await prisma.weeklyPlan.findUnique({ where: { id }, select: { createdById: true, eventId: true } });
    if (!existing || !canAccess(ctx, existing.createdById)) return notFound();
    await prisma.weeklyPlan.delete({ where: { id } });
    await deleteLinkedEvent(existing.eventId);
    return Response.json({ success: true });
  } catch (error) {
    return serverError("DELETE /api/nous/weekly/[id]", error);
  }
}
