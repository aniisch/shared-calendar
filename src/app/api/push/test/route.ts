import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { sendPushToUser } from "@/lib/push";
import { rateLimit, tooManyRequests } from "@/lib/security";

// POST /api/push/test - Notification de test sur tous mes appareils
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  if (!rateLimit(`push-test:${session.user.id}`, 5, 10 * 60 * 1000)) {
    return tooManyRequests();
  }
  const delivered = await sendPushToUser(session.user.id, {
    title: "Calendrier Couple",
    body: "Les notifications fonctionnent sur cet appareil ✓",
    url: "/settings/notifications",
    tag: "test",
  });
  return NextResponse.json({ delivered });
}
