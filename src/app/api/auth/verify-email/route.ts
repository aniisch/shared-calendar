import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AUTH_LIMITS, getClientIp, rateLimit, tooManyRequests } from "@/lib/security";

export async function POST(request: NextRequest) {
  try {
    const { limit, windowMs } = AUTH_LIMITS.token;
    if (!rateLimit(`verify:ip:${getClientIp(request.headers)}`, limit, windowMs)) {
      return tooManyRequests();
    }

    const { token } = await request.json();

    if (typeof token !== "string" || token.length === 0) {
      return NextResponse.json(
        { error: "Token requis" },
        { status: 400 }
      );
    }

    // Trouver le token
    const verificationToken = await prisma.token.findUnique({
      where: { token },
    });

    if (!verificationToken) {
      return NextResponse.json(
        { error: "Token invalide" },
        { status: 400 }
      );
    }

    // Vérifier le type
    if (verificationToken.type !== "EMAIL_VERIFICATION") {
      return NextResponse.json(
        { error: "Token invalide" },
        { status: 400 }
      );
    }

    // Vérifier l'expiration
    if (verificationToken.expiresAt < new Date()) {
      await prisma.token.delete({ where: { id: verificationToken.id } });
      return NextResponse.json(
        { error: "Ce lien a expiré. Veuillez vous réinscrire." },
        { status: 400 }
      );
    }

    // Vérifier si déjà utilisé
    if (verificationToken.usedAt) {
      return NextResponse.json(
        { error: "Ce lien a déjà été utilisé" },
        { status: 400 }
      );
    }

    // Consommer le jeton de façon atomique (un seul usage)
    const consumed = await prisma.token.updateMany({
      where: { id: verificationToken.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (consumed.count !== 1) {
      return NextResponse.json(
        { error: "Ce lien a déjà été utilisé" },
        { status: 400 }
      );
    }

    // Mettre à jour l'utilisateur
    await prisma.user.update({
      where: { email: verificationToken.email },
      data: { emailVerified: new Date() },
    });

    return NextResponse.json({
      message: "Email vérifié avec succès ! Vous pouvez maintenant vous connecter.",
    });
  } catch (error) {
    console.error("Erreur vérification email:", error);
    return NextResponse.json(
      { error: "Une erreur est survenue" },
      { status: 500 }
    );
  }
}
