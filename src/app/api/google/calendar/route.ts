import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listCalendars, revokeToken, syncLinkOnce } from "@/lib/google-calendar";
import { googleCalendarSettingsSchema } from "@/lib/validators";

const unauthorized = () => NextResponse.json({ error: "Non autorisé" }, { status: 401 });

// GET /api/google/calendar - État de la synchro (jamais le jeton)
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return unauthorized();
  const link = await prisma.googleCalendarLink.findUnique({
    where: { userId: session.user.id },
    select: {
      googleEmail: true, calendarId: true, calendarName: true, exportPrivate: true, includePartnerShared: true,
      importVisibility: true, lastSyncAt: true, lastError: true, _count: { select: { events: true } },
    },
  });
  return NextResponse.json({ configured: Boolean(process.env.GOOGLE_CLIENT_ID), link });
}

// PUT /api/google/calendar - Choisir l'agenda et les réglages
export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return unauthorized();
  const link = await prisma.googleCalendarLink.findUnique({ where: { userId: session.user.id } });
  if (!link) return NextResponse.json({ error: "Google Agenda n'est pas connecté" }, { status: 404 });
  const parsed = googleCalendarSettingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Données invalides" }, { status: 400 });
  const data = parsed.data;

  let calendar: { calendarId: string; calendarName: string; syncToken: null } | Record<string, never> = {};
  if (data.calendarId && data.calendarId !== link.calendarId) {
    // L'agenda doit être modifiable par ce compte Google
    const calendars = await listCalendars(link).catch(() => null);
    const chosen = calendars?.find((c) => c.id === data.calendarId);
    if (!chosen) return NextResponse.json({ error: "Agenda introuvable ou non modifiable" }, { status: 400 });
    await prisma.googleEventMap.deleteMany({ where: { linkId: link.id } });
    calendar = { calendarId: chosen.id, calendarName: chosen.summary.slice(0, 200), syncToken: null };
  }
  await prisma.googleCalendarLink.update({
    where: { id: link.id },
    data: {
      ...calendar,
      ...(data.exportPrivate !== undefined && { exportPrivate: data.exportPrivate }),
      ...(data.includePartnerShared !== undefined && { includePartnerShared: data.includePartnerShared }),
      ...(data.importVisibility && { importVisibility: data.importVisibility }),
    },
  });
  // Première synchro (ou réglages changés) tout de suite, en arrière-plan
  void syncLinkOnce(link.id).catch(() => {});
  return NextResponse.json({ ok: true });
}

// DELETE /api/google/calendar - Déconnecter (les événements restent des deux côtés)
export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) return unauthorized();
  const link = await prisma.googleCalendarLink.findUnique({ where: { userId: session.user.id } });
  if (!link) return NextResponse.json({ ok: true });
  await revokeToken(link);
  await prisma.googleCalendarLink.delete({ where: { id: link.id } });
  return NextResponse.json({ ok: true });
}
