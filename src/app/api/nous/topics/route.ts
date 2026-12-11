import { prisma } from "@/lib/prisma";
import { topicSchema } from "@/lib/validators";
import { badPerson, isCouplePerson, parseBody, requireCouple, serverError } from "@/lib/nous";

// GET /api/nous/topics - Sujets à aborder
export async function GET() {
  const ctx = await requireCouple();
  if (ctx instanceof Response) return ctx;
  const topics = await prisma.topic.findMany({
    where: { createdById: { in: ctx.ids } },
    orderBy: [{ createdAt: "desc" }],
    include: { meetingItems: { where: { meeting: { status: { not: "DONE" } } }, select: { id: true, meetingId: true } } },
  });
  return Response.json(topics);
}

// POST /api/nous/topics
export async function POST(request: Request) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const data = await parseBody(request, topicSchema);
    if (data instanceof Response) return data;
    if (!isCouplePerson(ctx, data.raisedById)) return badPerson();
    const topic = await prisma.topic.create({ data: { ...data, createdById: ctx.userId } });
    return Response.json(topic, { status: 201 });
  } catch (error) {
    return serverError("POST /api/nous/topics", error);
  }
}
