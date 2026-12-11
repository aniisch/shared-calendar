import { prisma } from "@/lib/prisma";
import { canAccess, closeMeeting, notFound, requireCouple, serverError } from "@/lib/nous";

// POST /api/nous/meetings/[id]/close - Clore la réunion : ce qui n'est pas
// tranché passe à l'ordre du jour de la suivante
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const { id } = await params;
    const meeting = await prisma.coupleMeeting.findUnique({ where: { id }, select: { createdById: true, status: true } });
    if (!meeting || !canAccess(ctx, meeting.createdById)) return notFound();
    if (meeting.status === "DONE") return Response.json({ error: "Réunion déjà close" }, { status: 400 });
    return Response.json(await closeMeeting(ctx, id));
  } catch (error) {
    return serverError("POST /api/nous/meetings/[id]/close", error);
  }
}
