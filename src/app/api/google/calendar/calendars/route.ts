import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listCalendars } from "@/lib/google-calendar";

// GET /api/google/calendar/calendars - Agendas modifiables du compte Google connecté
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const link = await prisma.googleCalendarLink.findUnique({ where: { userId: session.user.id } });
  if (!link) return NextResponse.json({ error: "Google Agenda n'est pas connecté" }, { status: 404 });
  try {
    return NextResponse.json(await listCalendars(link));
  } catch (error) {
    console.error("[google] agendas :", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Impossible de lire vos agendas Google : reconnectez Google Agenda" }, { status: 502 });
  }
}
