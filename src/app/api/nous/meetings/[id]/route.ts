import { prisma } from "@/lib/prisma";
import { coupleMeetingSchema } from "@/lib/validators";
import { badPerson, canAccess, deleteLinkedEvent, isCouplePerson, notFound, parseBody, requireCouple, serverError, syncMeetingEvent } from "@/lib/nous";

type Params = { params: Promise<{ id: string }> };

// PUT /api/nous/meetings/[id] - Date, lieu, compte-rendu…
export async function PUT(request: Request, { params }: Params) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const existing = await prisma.coupleMeeting.findUnique({ where: { id }, select: { createdById: true } });
    if (!existing || !canAccess(ctx, existing.createdById)) return notFound();
    const data = await parseBody(request, coupleMeetingSchema);
    if (data instanceof Response) return data;
    if (!isCouplePerson(ctx, data.organizerId)) return badPerson();
    await prisma.coupleMeeting.update({ where: { id }, data });
    await syncMeetingEvent(id, ctx);
    return Response.json({ success: true });
  } catch (error) {
    return serverError("PUT /api/nous/meetings/[id]", error);
  }
}

// DELETE /api/nous/meetings/[id] - Supprime aussi son événement et son ordre du jour
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const existing = await prisma.coupleMeeting.findUnique({ where: { id }, select: { createdById: true, eventId: true } });
    if (!existing || !canAccess(ctx, existing.createdById)) return notFound();
    await prisma.coupleMeeting.delete({ where: { id } });
    await deleteLinkedEvent(existing.eventId);
    return Response.json({ success: true });
  } catch (error) {
    return serverError("DELETE /api/nous/meetings/[id]", error);
  }
}
