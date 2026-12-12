import { prisma } from "@/lib/prisma";
import { agendaItemSchema } from "@/lib/validators";
import { canAccess, notFound, parseBody, planActivity, requireCouple, serverError, type CoupleContext } from "@/lib/nous";

type Params = { params: Promise<{ itemId: string }> };

async function loadItem(ctx: CoupleContext, itemId: string) {
  const item = await prisma.meetingItem.findUnique({
    where: { id: itemId },
    include: { meeting: { select: { createdById: true } } },
  });
  return item && canAccess(ctx, item.meeting.createdById) ? item : null;
}

// PUT /api/nous/agenda/[itemId] - Décision prise en réunion
export async function PUT(request: Request, { params }: Params) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { itemId } = await params;
    const item = await loadItem(ctx, itemId);
    if (!item) return notFound();
    const data = await parseBody(request, agendaItemSchema);
    if (data instanceof Response) return data;

    if (item.activityId && !["PENDING", "PLANNED", "LATER"].includes(data.outcome)) {
      return Response.json({ error: "Une activité est planifiée ou reportée" }, { status: 400 });
    }
    if (item.topicId && !["PENDING", "RESOLVED", "CONTINUE"].includes(data.outcome)) {
      return Response.json({ error: "Une discussion est résolue ou à reprendre" }, { status: 400 });
    }

    let eventId = item.eventId;
    if (item.activityId && data.outcome === "PLANNED") {
      if (!data.plan && !eventId) return Response.json({ error: "Choisissez une date" }, { status: 400 });
      if (data.plan) eventId = await planActivity(ctx, item.activityId, data.plan, eventId);
    }

    const updated = await prisma.meetingItem.update({
      where: { id: itemId },
      data: { outcome: data.outcome, note: data.note ?? null, eventId },
    });

    // La discussion suit la décision prise en réunion
    if (item.topicId && data.outcome !== "PENDING") {
      await prisma.topic.update({
        where: { id: item.topicId },
        data: {
          status: data.outcome === "RESOLVED" ? "RESOLVED" : "IN_PROGRESS",
          discussionDate: new Date(),
          ...(data.note && { actions: data.note }),
        },
      });
    }
    return Response.json(updated);
  } catch (error) {
    return serverError("PUT /api/nous/agenda/[itemId]", error);
  }
}

// DELETE /api/nous/agenda/[itemId] - Retirer de l'ordre du jour
// (l'événement éventuellement planifié reste dans le calendrier)
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { itemId } = await params;
    const item = await loadItem(ctx, itemId);
    if (!item) return notFound();
    await prisma.meetingItem.delete({ where: { id: itemId } });
    return Response.json({ success: true });
  } catch (error) {
    return serverError("DELETE /api/nous/agenda/[itemId]", error);
  }
}

