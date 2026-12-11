import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAllowedPushEndpoint } from "@/lib/push";

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(1000).refine(isAllowedPushEndpoint, "Service push non reconnu"),
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
});

// POST /api/push/subscribe - Enregistrer l'abonnement push de cet appareil
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const result = subscriptionSchema.safeParse(await request.json());
    if (!result.success) {
      return NextResponse.json({ error: result.error.issues[0].message }, { status: 400 });
    }
    const { endpoint, keys } = result.data;
    const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;

    // Un endpoint identifie un appareil : s'il appartenait à l'autre compte
    // (connexion sur le même téléphone), il passe au compte actuel.
    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { userId: session.user.id, endpoint, p256dh: keys.p256dh, auth: keys.auth, userAgent },
      update: { userId: session.user.id, p256dh: keys.p256dh, auth: keys.auth, userAgent },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erreur POST /api/push/subscribe:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

// DELETE /api/push/subscribe - Désabonner cet appareil
export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }
    const { endpoint } = await request.json();
    if (typeof endpoint !== "string") {
      return NextResponse.json({ error: "endpoint requis" }, { status: 400 });
    }
    await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: session.user.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erreur DELETE /api/push/subscribe:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
