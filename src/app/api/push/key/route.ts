import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getVapidPublicKey } from "@/lib/push";

// GET /api/push/key - Clé publique VAPID (nécessaire pour s'abonner)
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const key = getVapidPublicKey();
  if (!key) {
    return NextResponse.json({ error: "Notifications push non configurées" }, { status: 503 });
  }
  return NextResponse.json({ publicKey: key });
}
