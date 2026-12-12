import { prisma } from "@/lib/prisma";
import { ideaReactionSchema } from "@/lib/validators";
import { notFound, parseBody, requireCouple, serverError } from "@/lib/nous";

// PUT /api/nous/ideas/[id]/react - ❤️ / masquer une idée (null = retirer), pour soi seulement
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const data = await parseBody(request, ideaReactionSchema);
    if (data instanceof Response) return data;
    const idea = await prisma.idea.findUnique({ where: { id }, select: { id: true } });
    if (!idea) return notFound();

    const where = { ideaId_userId: { ideaId: id, userId: ctx.userId } };
    if (data.value === null) await prisma.ideaReaction.deleteMany({ where: { ideaId: id, userId: ctx.userId } });
    else await prisma.ideaReaction.upsert({ where, create: { ideaId: id, userId: ctx.userId, value: data.value }, update: { value: data.value } });
    return Response.json({ ok: true });
  } catch (error) {
    return serverError("PUT /api/nous/ideas/[id]/react", error);
  }
}
