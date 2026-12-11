import { prisma } from "@/lib/prisma";
import { weeklyPlanSchema } from "@/lib/validators";
import { badPerson, isCoupleActivity, isCouplePerson, markActivityDone, notFound, parseBody, requireCouple, serverError, syncWeeklyPlanEvent } from "@/lib/nous";

const weeklyInclude = { activity: true } as const;

// GET /api/nous/weekly - Planning des activités par semaine
export async function GET() {
  const ctx = await requireCouple();
  if (ctx instanceof Response) return ctx;
  const plans = await prisma.weeklyPlan.findMany({
    where: { createdById: { in: ctx.ids } },
    include: weeklyInclude,
    orderBy: [{ startDate: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
  });
  return Response.json(plans);
}

// POST /api/nous/weekly - Planifier une activité (crée l'événement partagé si datée)
export async function POST(request: Request) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const data = await parseBody(request, weeklyPlanSchema);
    if (data instanceof Response) return data;
    if (!isCouplePerson(ctx, data.responsibleId)) return badPerson();
    if (!(await isCoupleActivity(ctx, data.activityId))) return notFound();

    const plan = await prisma.weeklyPlan.create({ data: { ...data, createdById: ctx.userId } });
    await syncWeeklyPlanEvent(plan.id, ctx);
    if (plan.done) await markActivityDone(plan.activityId);
    return Response.json(await prisma.weeklyPlan.findUnique({ where: { id: plan.id }, include: weeklyInclude }), { status: 201 });
  } catch (error) {
    return serverError("POST /api/nous/weekly", error);
  }
}
