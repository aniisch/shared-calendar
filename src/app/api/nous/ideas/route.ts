import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ideaQuerySchema } from "@/lib/validators";
import { requireCouple, serverError } from "@/lib/nous";

const PAGE = 30;
const DAY = 24 * 60 * 60 * 1000;

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Période demandée (heure du serveur = Europe/Paris). */
function period(when: "weekend" | "week" | "month", now = new Date()): [Date, Date] {
  const today = startOfDay(now);
  if (when === "weekend") {
    const day = today.getDay(); // 0 dimanche … 6 samedi
    const saturday = new Date(today.getTime() + (day === 0 ? -1 : 6 - day) * DAY);
    return [day === 0 || day === 6 ? now : saturday, new Date(saturday.getTime() + 2 * DAY - 1)];
  }
  return [now, new Date(today.getTime() + (when === "week" ? 7 : 31) * DAY - 1)];
}

// GET /api/nous/ideas - Idées du moment, filtrées, 30 par page
export async function GET(request: Request) {
  try {
    const ctx = await requireCouple();
    if (ctx instanceof Response) return ctx;
    const query = ideaQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    const now = new Date();

    const and: Prisma.IdeaWhereInput[] = [
      // Pas encore terminée (les articles n'ont pas de date)
      { OR: [{ endDate: null }, { endDate: { gte: now } }] },
    ];
    if (query.view === "hidden") and.push({ reactions: { some: { userId: ctx.userId, value: "HIDE" } } });
    else and.push({ reactions: { none: { userId: ctx.userId, value: "HIDE" } } });
    if (query.view === "liked") and.push({ reactions: { some: { userId: { in: ctx.ids }, value: "LIKE" } } });
    if (query.when !== "all") {
      const [from, to] = period(query.when, now);
      and.push({ startDate: { lte: to } }, { endDate: { gte: from } });
    }
    if (query.source) and.push({ source: query.source });
    if (query.category) and.push({ category: query.category });
    if (query.free) and.push({ free: true });
    if (!query.kids) and.push({ OR: [{ tags: null }, { NOT: { tags: { contains: "Enfants" } } }] });
    if (query.q) and.push({ OR: [{ title: { contains: query.q } }, { place: { contains: query.q } }, { summary: { contains: query.q } }] });

    // Tri : ce qui a lieu le plus tôt d'abord (« en cours » = aujourd'hui),
    // les articles récents mêlés au jour de leur publication.
    const rows = await prisma.idea.findMany({
      where: { AND: and },
      select: { id: true, startDate: true, createdAt: true },
    });
    const today = startOfDay(now).getTime();
    const key = (r: (typeof rows)[number]) =>
      r.startDate ? Math.max(startOfDay(r.startDate).getTime(), today) : startOfDay(r.createdAt).getTime();
    rows.sort((a, b) => key(a) - key(b) || b.createdAt.getTime() - a.createdAt.getTime());
    const pageIds = rows.slice(query.offset, query.offset + PAGE).map((r) => r.id);

    const ideas = await prisma.idea.findMany({
      where: { id: { in: pageIds } },
      include: {
        reactions: { where: { userId: { in: ctx.ids } }, select: { userId: true, value: true } },
        activities: { where: { createdById: { in: ctx.ids } }, select: { id: true }, take: 1 },
      },
    });
    const byId = new Map(ideas.map((i) => [i.id, i]));
    const items = pageIds.flatMap((id) => {
      const idea = byId.get(id);
      if (!idea) return [];
      const { reactions, activities, ...rest } = idea;
      return [{
        ...rest,
        myReaction: reactions.find((r) => r.userId === ctx.userId)?.value ?? null,
        likedBy: reactions.filter((r) => r.value === "LIKE").map((r) => r.userId),
        activityId: activities[0]?.id ?? null,
      }];
    });

    const runs = await prisma.ideaSourceRun.findMany({ select: { source: true, lastRunAt: true, ok: true, count: true } });
    return Response.json({ items, total: rows.length, offset: query.offset, pageSize: PAGE, runs });
  } catch (error) {
    return serverError("GET /api/nous/ideas", error);
  }
}
