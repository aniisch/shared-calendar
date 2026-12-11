import { prisma } from "@/lib/prisma";
import { coupleMeetingSchema } from "@/lib/validators";
import { badPerson, canAccess, deleteLinkedEvent, isCouplePerson, notFound, parseBody, requireCouple, serverError, syncMeetingEvent, type CoupleContext } from "@/lib/nous";

type Params = { params: Promise<{ id: string }> };

async function coupleTopicIds(ctx: CoupleContext, ids: string[]) {
  if (!ids.length) return [];
  const topics = await prisma.topic.findMany({ where: { id: { in: ids }, createdById: { in: ctx.ids } }, select: { id: true } });
  return topics.map((t) => ({ id: t.id }));
}

// PUT /api/nous/meetings/[id]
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
    const { topicsDiscussedIds, topicsResolvedIds, ...fields } = data;

    await prisma.coupleMeeting.update({
      where: { id },
      data: {
        ...fields,
        ...(topicsDiscussedIds && { topicsDiscussed: { set: await coupleTopicIds(ctx, topicsDiscussedIds) } }),
        ...(topicsResolvedIds && { topicsResolved: { set: await coupleTopicIds(ctx, topicsResolvedIds) } }),
      },
    });
    // Sujets résolus en réunion → marqués résolus
    if (topicsResolvedIds?.length) {
      await prisma.topic.updateMany({
        where: { id: { in: topicsResolvedIds }, createdById: { in: ctx.ids } },
        data: { status: "RESOLVED" },
      });
    }
    await syncMeetingEvent(id, ctx);
    return Response.json(
      await prisma.coupleMeeting.findUnique({
        where: { id },
        include: { topicsDiscussed: { select: { id: true, title: true } }, topicsResolved: { select: { id: true, title: true } } },
      })
    );
  } catch (error) {
    return serverError("PUT /api/nous/meetings/[id]", error);
  }
}

// DELETE /api/nous/meetings/[id]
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
