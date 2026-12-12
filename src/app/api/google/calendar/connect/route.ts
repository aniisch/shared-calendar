import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { authorizationUrl } from "@/lib/google-calendar";

// GET /api/google/calendar/connect - Démarre l'autorisation Google Agenda
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.json({ error: "Google n'est pas configuré" }, { status: 503 });
  }
  // Anti-CSRF : état aléatoire lié à l'utilisateur, vérifié au retour
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set("gcal_state", `${state}.${session.user.id}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/google/calendar",
    maxAge: 600,
  });
  return NextResponse.redirect(authorizationUrl(state));
}
