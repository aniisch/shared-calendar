import { prisma } from "@/lib/prisma";
import { monthlySurpriseSchema } from "@/lib/validators";
import { badPerson, canAccess, deleteLinkedEvent, isCoupleActivity, isCouplePerson, isSurpriseHiddenFor, maskSurprise, markActivityDone, notFound, parseBody, requireCouple, serverError, syncSurpriseEvent } from "@/lib/nous";

type Params = { params: Promise<{ id: string }> };

const forbidden = () =>
  Response.json({ error: "C'est une surprise : seul le responsable peut la modifier" }, { status: 403 });

// PUT /api/nous/surprises/[id] - Réservé au responsable (sinon l'activité
// secrète, masquée dans son formulaire, serait effacée)
export async function PUT(request: Request, { params }: Params) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const existing = await prisma.monthlySurprise.findUnique({ where: { id }, select: { createdById: true, responsibleId: true } });
    if (!existing || !canAccess(ctx, existing.createdById)) return notFound();
    if (isSurpriseHiddenFor(ctx, existing)) return forbidden();

    const data = await parseBody(request, monthlySurpriseSchema);
    if (data instanceof Response) return data;
    if (!isCouplePerson(ctx, data.responsibleId)) return badPerson();
    if (!(await isCoupleActivity(ctx, data.activityId))) return notFound();

    const surprise = await prisma.monthlySurprise.update({ where: { id }, data });
    await syncSurpriseEvent(id, ctx);
    if (surprise.status === "DONE") await markActivityDone(surprise.activityId);
    const updated = await prisma.monthlySurprise.findUniqueOrThrow({ where: { id }, include: { activity: true } });
    return Response.json(maskSurprise(ctx, updated));
  } catch (error) {
    return serverError("PUT /api/nous/surprises/[id]", error);
  }
}

// DELETE /api/nous/surprises/[id]
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const existing = await prisma.monthlySurprise.findUnique({ where: { id }, select: { createdById: true, responsibleId: true, eventId: true } });
    if (!existing || !canAccess(ctx, existing.createdById)) return notFound();
    if (isSurpriseHiddenFor(ctx, existing)) return forbidden();
    await prisma.monthlySurprise.delete({ where: { id } });
    await deleteLinkedEvent(existing.eventId);
    return Response.json({ success: true });
  } catch (error) {
    return serverError("DELETE /api/nous/surprises/[id]", error);
  }
}
