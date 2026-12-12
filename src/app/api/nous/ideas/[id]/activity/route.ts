import { prisma } from "@/lib/prisma";
import { notFound, requireCouple, serverError } from "@/lib/nous";

const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });

// POST /api/nous/ideas/[id]/activity - Garder une idée : elle devient une activité du couple
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const idea = await prisma.idea.findUnique({ where: { id } });
    if (!idea) return notFound();

    const existing = await prisma.activity.findFirst({ where: { ideaId: id, createdById: { in: ctx.ids } }, select: { id: true } });
    if (existing) return Response.json({ error: "Déjà dans vos activités", activityId: existing.id }, { status: 409 });

    const dates = idea.startDate && idea.endDate
      ? `📅 Du ${dateFmt.format(idea.startDate)} au ${dateFmt.format(idea.endDate)}`
      : null;
    const notes = [dates, idea.priceText && `💶 ${idea.priceText}`, idea.summary].filter(Boolean).join("\n").slice(0, 2000) || null;
    const location = [idea.place, idea.zipcode].filter(Boolean).join(" ").slice(0, 200) || null;

    const activity = await prisma.activity.create({
      data: {
        title: idea.title.slice(0, 150),
        category: idea.category,
        budget: idea.free ? "FREE" : null,
        location,
        link: idea.url,
        notes,
        ideaId: idea.id,
        createdById: ctx.userId,
      },
    });
    return Response.json(activity, { status: 201 });
  } catch (error) {
    return serverError("POST /api/nous/ideas/[id]/activity", error);
  }
}
