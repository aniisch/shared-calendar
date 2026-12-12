import { prisma } from "@/lib/prisma";
import { activitySchema } from "@/lib/validators";
import { canAccess, notFound, parseBody, requireCouple, serverError } from "@/lib/nous";

type Params = { params: Promise<{ id: string }> };

async function load(id: string) {
  return prisma.activity.findUnique({ where: { id }, select: { id: true, createdById: true } });
}

// PUT /api/nous/activities/[id]
export async function PUT(request: Request, { params }: Params) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const existing = await load(id);
    if (!existing || !canAccess(ctx, existing.createdById)) return notFound();
    const data = await parseBody(request, activitySchema);
    if (data instanceof Response) return data;
    const activity = await prisma.activity.update({ where: { id }, data: { ...data, link: data.link || null } });
    return Response.json(activity);
  } catch (error) {
    return serverError("PUT /api/nous/activities/[id]", error);
  }
}

// DELETE /api/nous/activities/[id]
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const existing = await load(id);
    if (!existing || !canAccess(ctx, existing.createdById)) return notFound();
    await prisma.activity.delete({ where: { id } });
    return Response.json({ success: true });
  } catch (error) {
    return serverError("DELETE /api/nous/activities/[id]", error);
  }
}
