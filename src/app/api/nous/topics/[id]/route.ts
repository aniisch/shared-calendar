import { prisma } from "@/lib/prisma";
import { topicSchema } from "@/lib/validators";
import { badPerson, canAccess, isCouplePerson, notFound, parseBody, requireCouple, serverError } from "@/lib/nous";

type Params = { params: Promise<{ id: string }> };

// PUT /api/nous/topics/[id]
export async function PUT(request: Request, { params }: Params) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const existing = await prisma.topic.findUnique({ where: { id }, select: { createdById: true } });
    if (!existing || !canAccess(ctx, existing.createdById)) return notFound();
    const data = await parseBody(request, topicSchema);
    if (data instanceof Response) return data;
    if (!isCouplePerson(ctx, data.raisedById)) return badPerson();
    return Response.json(await prisma.topic.update({ where: { id }, data }));
  } catch (error) {
    return serverError("PUT /api/nous/topics/[id]", error);
  }
}

// DELETE /api/nous/topics/[id]
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const existing = await prisma.topic.findUnique({ where: { id }, select: { createdById: true } });
    if (!existing || !canAccess(ctx, existing.createdById)) return notFound();
    await prisma.topic.delete({ where: { id } });
    return Response.json({ success: true });
  } catch (error) {
    return serverError("DELETE /api/nous/topics/[id]", error);
  }
}
