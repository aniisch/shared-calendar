import { prisma } from "@/lib/prisma";
import { activitySchema } from "@/lib/validators";
import { parseBody, requireCouple, serverError } from "@/lib/nous";

// GET /api/nous/activities - Activités candidates du couple
export async function GET() {
  const ctx = await requireCouple();
  if (ctx instanceof Response) return ctx;
  const activities = await prisma.activity.findMany({
    where: { createdById: { in: ctx.ids } },
    orderBy: [{ doneTogether: "asc" }, { createdAt: "desc" }],
    include: {
      // Prochaine date planifiée (événement à venir)
      plannedEvents: {
        where: { endDate: { gte: new Date() } },
        orderBy: { startDate: "asc" },
        take: 1,
        select: { id: true, startDate: true, isAllDay: true },
      },
      // À l'ordre du jour d'une réunion pas encore close
      meetingItems: { where: { meeting: { status: { not: "DONE" } } }, select: { id: true, meetingId: true } },
    },
  });
  return Response.json(activities);
}

// POST /api/nous/activities - Ajouter une activité candidate
export async function POST(request: Request) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const data = await parseBody(request, activitySchema);
    if (data instanceof Response) return data;
    const activity = await prisma.activity.create({ data: { ...data, link: data.link || null, createdById: ctx.userId } });
    return Response.json(activity, { status: 201 });
  } catch (error) {
    return serverError("POST /api/nous/activities", error);
  }
}
