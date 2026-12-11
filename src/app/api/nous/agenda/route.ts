import { prisma } from "@/lib/prisma";
import { agendaAddSchema } from "@/lib/validators";
import { addToAgenda, canAccess, nextOpenMeeting, notFound, parseBody, requireCouple, serverError } from "@/lib/nous";

// POST /api/nous/agenda - Ajouter une activité ou une discussion à l'ordre du
// jour d'une réunion (par défaut la prochaine, créée au besoin)
export async function POST(request: Request) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const data = await parseBody(request, agendaAddSchema);
    if (data instanceof Response) return data;

    const ref = data.activityId
      ? await prisma.activity.findUnique({ where: { id: data.activityId }, select: { createdById: true } })
      : await prisma.topic.findUnique({ where: { id: data.topicId! }, select: { createdById: true } });
    if (!ref || !canAccess(ctx, ref.createdById)) return notFound();

    let meetingId = data.meetingId;
    if (meetingId) {
      const meeting = await prisma.coupleMeeting.findUnique({ where: { id: meetingId }, select: { createdById: true } });
      if (!meeting || !canAccess(ctx, meeting.createdById)) return notFound();
    } else {
      meetingId = (await nextOpenMeeting(ctx)).id;
    }

    const item = await addToAgenda(meetingId, { activityId: data.activityId, topicId: data.topicId });
    return Response.json(item, { status: 201 });
  } catch (error) {
    return serverError("POST /api/nous/agenda", error);
  }
}
