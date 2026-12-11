import { prisma } from "@/lib/prisma";
import { coupleMeetingSchema } from "@/lib/validators";
import { badPerson, isCouplePerson, parseBody, requireCouple, serverError, syncMeetingEvent, type CoupleContext } from "@/lib/nous";

const meetingInclude = {
  topicsDiscussed: { select: { id: true, title: true } },
  topicsResolved: { select: { id: true, title: true } },
} as const;

/** Ne garde que les sujets du couple. */
async function coupleTopicIds(ctx: CoupleContext, ids: string[] | undefined) {
  if (!ids?.length) return [];
  const topics = await prisma.topic.findMany({ where: { id: { in: ids }, createdById: { in: ctx.ids } }, select: { id: true } });
  return topics.map((t) => ({ id: t.id }));
}

// GET /api/nous/meetings - Réunions de couple
export async function GET() {
  const ctx = await requireCouple();
  if (ctx instanceof Response) return ctx;
  const meetings = await prisma.coupleMeeting.findMany({
    where: { createdById: { in: ctx.ids } },
    include: meetingInclude,
    orderBy: [{ date: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
  });
  return Response.json(meetings);
}

// POST /api/nous/meetings
export async function POST(request: Request) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const data = await parseBody(request, coupleMeetingSchema);
    if (data instanceof Response) return data;
    if (!isCouplePerson(ctx, data.organizerId)) return badPerson();
    const { topicsDiscussedIds, topicsResolvedIds, ...fields } = data;

    const meeting = await prisma.coupleMeeting.create({
      data: {
        ...fields,
        createdById: ctx.userId,
        topicsDiscussed: { connect: await coupleTopicIds(ctx, topicsDiscussedIds) },
        topicsResolved: { connect: await coupleTopicIds(ctx, topicsResolvedIds) },
      },
    });
    await syncMeetingEvent(meeting.id, ctx);
    return Response.json(await prisma.coupleMeeting.findUnique({ where: { id: meeting.id }, include: meetingInclude }), { status: 201 });
  } catch (error) {
    return serverError("POST /api/nous/meetings", error);
  }
}
