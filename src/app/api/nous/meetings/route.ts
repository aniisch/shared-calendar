import { prisma } from "@/lib/prisma";
import { coupleMeetingSchema } from "@/lib/validators";
import { badPerson, isCouplePerson, parseBody, requireCouple, serverError, syncMeetingEvent } from "@/lib/nous";

// Ordre du jour : activités (avec la date planifiée) et discussions
const meetingInclude = {
  items: {
    orderBy: { position: "asc" as const },
    include: {
      activity: { select: { id: true, title: true, location: true, doneTogether: true } },
      topic: { select: { id: true, title: true, priority: true, status: true } },
      event: { select: { id: true, startDate: true, isAllDay: true } },
    },
  },
};

// GET /api/nous/meetings - Réunions de couple avec leur ordre du jour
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

// POST /api/nous/meetings - Préparer une réunion
export async function POST(request: Request) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const data = await parseBody(request, coupleMeetingSchema);
    if (data instanceof Response) return data;
    if (!isCouplePerson(ctx, data.organizerId)) return badPerson();
    const meeting = await prisma.coupleMeeting.create({ data: { ...data, createdById: ctx.userId } });
    await syncMeetingEvent(meeting.id, ctx);
    return Response.json(await prisma.coupleMeeting.findUnique({ where: { id: meeting.id }, include: meetingInclude }), { status: 201 });
  } catch (error) {
    return serverError("POST /api/nous/meetings", error);
  }
}
