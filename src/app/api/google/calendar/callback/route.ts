import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { exchangeCode } from "@/lib/google-calendar";
import { prisma } from "@/lib/prisma";

function back(request: Request, status: string) {
  const base = process.env.AUTH_URL || process.env.NEXTAUTH_URL || new URL(request.url).origin;
  return NextResponse.redirect(new URL(`/settings/google?google=${status}`, base));
}

function sameState(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// GET /api/google/calendar/callback - Retour de Google après autorisation
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return back(request, "error");
  const params = new URL(request.url).searchParams;
  const jar = await cookies();
  const stored = jar.get("gcal_state")?.value ?? "";
  jar.delete({ name: "gcal_state", path: "/api/google/calendar" });

  const [state, userId] = stored.split(".");
  const received = params.get("state") ?? "";
  if (!state || userId !== session.user.id || !sameState(state, received)) return back(request, "error");
  if (params.get("error")) return back(request, "denied");
  const code = params.get("code");
  if (!code) return back(request, "error");

  try {
    const { refreshTokenEnc, email } = await exchangeCode(code);
    const existing = await prisma.googleCalendarLink.findUnique({ where: { userId: session.user.id } });
    if (!existing) {
      await prisma.googleCalendarLink.create({ data: { userId: session.user.id, refreshTokenEnc, googleEmail: email } });
    } else if (existing.googleEmail !== email) {
      // Autre compte Google : on repart de zéro (agenda à choisir, correspondances vidées)
      await prisma.googleEventMap.deleteMany({ where: { linkId: existing.id } });
      await prisma.googleCalendarLink.update({
        where: { id: existing.id },
        data: { refreshTokenEnc, googleEmail: email, calendarId: null, calendarName: null, syncToken: null, lastError: null },
      });
    } else {
      await prisma.googleCalendarLink.update({ where: { id: existing.id }, data: { refreshTokenEnc, lastError: null } });
    }
    return back(request, "connected");
  } catch (error) {
    console.error("[google] autorisation :", error instanceof Error ? error.message : error);
    return back(request, "error");
  }
}
