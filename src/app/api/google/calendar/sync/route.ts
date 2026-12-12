import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { syncLinkOnce } from "@/lib/google-calendar";
import { rateLimit, tooManyRequests } from "@/lib/security";

// POST /api/google/calendar/sync - Synchroniser maintenant (6 fois par heure au plus)
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!rateLimit(`gcal-sync:${session.user.id}`, 6, 60 * 60 * 1000)) return tooManyRequests();
  const link = await prisma.googleCalendarLink.findUnique({ where: { userId: session.user.id }, select: { id: true, calendarId: true } });
  if (!link?.calendarId) return NextResponse.json({ error: "Choisissez d'abord un agenda" }, { status: 400 });
  try {
    const result = await syncLinkOnce(link.id);
    if (!result) return NextResponse.json({ error: "Synchronisation déjà en cours" }, { status: 409 });
    return NextResponse.json(result);
  } catch {
    const fresh = await prisma.googleCalendarLink.findUnique({ where: { id: link.id }, select: { lastError: true } });
    return NextResponse.json({ error: fresh?.lastError ?? "Échec de la synchronisation" }, { status: 502 });
  }
}
