import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/notifications - Liste des notifications
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Non autorisé" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get("unread") === "true";
    const parsedLimit = parseInt(searchParams.get("limit") || "20", 10);
    const limit = Number.isNaN(parsedLimit) ? 20 : Math.min(Math.max(parsedLimit, 1), 100);

    const where = {
      userId: session.user.id,
      ...(unreadOnly ? { read: false } : {}),
    };

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        include: {
          event: {
            select: {
              id: true,
              title: true,
              startDate: true,
              ownerId: true,
              visibility: true,
            },
          },
          todo: {
            select: {
              id: true,
              title: true,
              ownerId: true,
              assigneeId: true,
              isShared: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.notification.count({
        where: {
          userId: session.user.id,
          read: false,
        },
      }),
    ]);

    // Les détails liés (titre, date) sont lus en direct : ne les renvoyer que
    // si l'utilisateur peut encore les voir (événement devenu privé, tâche
    // devenue personnelle ou plus assignée, partenaire délié…).
    const userId = session.user.id;
    const partnerId = session.user.partnerId ?? null;
    const visible = notifications.map(({ event, todo, ...n }) => {
      let safeEvent: { id: string; title: string; startDate: Date } | null = null;
      if (event) {
        const mine = event.ownerId === userId;
        const partners = partnerId !== null && event.ownerId === partnerId;
        if (mine || (partners && event.visibility === "SHARED")) {
          safeEvent = { id: event.id, title: event.title, startDate: event.startDate };
        } else if (partners && event.visibility === "BUSY_ONLY") {
          safeEvent = { id: event.id, title: "Occupé", startDate: event.startDate };
        }
      }
      const todoVisible = todo && (
        todo.ownerId === userId ||
        todo.assigneeId === userId ||
        (partnerId !== null && todo.ownerId === partnerId && todo.isShared)
      );
      return { ...n, event: safeEvent, todo: todoVisible ? { id: todo.id, title: todo.title } : null };
    });

    return NextResponse.json({
      notifications: visible,
      unreadCount,
    });
  } catch (error) {
    console.error("Erreur GET /api/notifications:", error);
    return NextResponse.json(
      { error: "Erreur serveur" },
      { status: 500 }
    );
  }
}

// PATCH /api/notifications - Marquer comme lu
export async function PATCH(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Non autorisé" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { ids, markAllRead } = body;

    if (markAllRead) {
      // Marquer toutes les notifications comme lues
      await prisma.notification.updateMany({
        where: {
          userId: session.user.id,
          read: false,
        },
        data: {
          read: true,
          readAt: new Date(),
        },
      });
    } else if (ids && Array.isArray(ids)) {
      // Marquer les notifications spécifiées comme lues
      await prisma.notification.updateMany({
        where: {
          id: { in: ids },
          userId: session.user.id,
        },
        data: {
          read: true,
          readAt: new Date(),
        },
      });
    }

    // Retourner le nouveau compte non lu
    const unreadCount = await prisma.notification.count({
      where: {
        userId: session.user.id,
        read: false,
      },
    });

    return NextResponse.json({ success: true, unreadCount });
  } catch (error) {
    console.error("Erreur PATCH /api/notifications:", error);
    return NextResponse.json(
      { error: "Erreur serveur" },
      { status: 500 }
    );
  }
}

// DELETE /api/notifications - Supprimer des notifications
export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Non autorisé" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const clearAll = searchParams.get("clearAll") === "true";

    if (clearAll) {
      // Supprimer toutes les notifications lues
      await prisma.notification.deleteMany({
        where: {
          userId: session.user.id,
          read: true,
        },
      });
    } else if (id) {
      // Supprimer une notification spécifique
      await prisma.notification.deleteMany({
        where: {
          id,
          userId: session.user.id,
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erreur DELETE /api/notifications:", error);
    return NextResponse.json(
      { error: "Erreur serveur" },
      { status: 500 }
    );
  }
}
