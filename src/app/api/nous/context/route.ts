import { prisma } from "@/lib/prisma";
import { nextSurpriseResponsible, requireCouple } from "@/lib/nous";

// GET /api/nous/context - Les deux partenaires et à qui est le tour de la surprise
export async function GET() {
  const ctx = await requireCouple();
  if (ctx instanceof Response) return ctx;
  const people = await prisma.user.findMany({
    where: { id: { in: ctx.ids } },
    select: { id: true, name: true, firstName: true, avatar: true, image: true },
  });
  const label = (u: (typeof people)[number]) => u.firstName || u.name || "Partenaire";
  const me = people.find((p) => p.id === ctx.userId);
  const partner = people.find((p) => p.id === ctx.partnerId);
  return Response.json({
    me: me ? { id: me.id, name: label(me) } : null,
    partner: partner ? { id: partner.id, name: label(partner) } : null,
    nextSurpriseResponsibleId: await nextSurpriseResponsible(ctx),
  });
}
