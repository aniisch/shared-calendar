import { prisma } from "@/lib/prisma";
import { monthlySurpriseSchema } from "@/lib/validators";
import { badPerson, isCoupleActivity, isCouplePerson, maskSurprise, markActivityDone, notFound, parseBody, requireCouple, serverError, syncSurpriseEvent } from "@/lib/nous";

// GET /api/nous/surprises - Activités importantes du mois (activité masquée
// pour celui qui ne la prépare pas)
export async function GET() {
  const ctx = await requireCouple();
  if (ctx instanceof Response) return ctx;
  const surprises = await prisma.monthlySurprise.findMany({
    where: { createdById: { in: ctx.ids } },
    include: { activity: true },
    orderBy: { month: "desc" },
  });
  return Response.json(surprises.map((s) => maskSurprise(ctx, s)));
}

// POST /api/nous/surprises
export async function POST(request: Request) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const data = await parseBody(request, monthlySurpriseSchema);
    if (data instanceof Response) return data;
    if (!isCouplePerson(ctx, data.responsibleId)) return badPerson();
    // On ne peut choisir l'activité (secrète) que pour une surprise qu'on prépare
    if (data.responsibleId && data.responsibleId !== ctx.userId && (data.activityId || data.secretNotes)) {
      return Response.json({ error: "Seul le responsable choisit l'activité surprise" }, { status: 403 });
    }
    if (!(await isCoupleActivity(ctx, data.activityId))) return notFound();

    const surprise = await prisma.monthlySurprise.create({ data: { ...data, createdById: ctx.userId } });
    await syncSurpriseEvent(surprise.id, ctx);
    if (surprise.status === "DONE") await markActivityDone(surprise.activityId);
    const created = await prisma.monthlySurprise.findUniqueOrThrow({ where: { id: surprise.id }, include: { activity: true } });
    return Response.json(maskSurprise(ctx, created), { status: 201 });
  } catch (error) {
    return serverError("POST /api/nous/surprises", error);
  }
}
