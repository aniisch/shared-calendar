import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canUseCategory, forbiddenCategory, toBusyOnlyEvent } from "@/lib/security";
import { eventSchema } from "@/lib/validators";
import { startOfDay, endOfDay, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addMilliseconds, differenceInMilliseconds } from "date-fns";
import { notifyEventCreated } from "@/lib/notifications";
import { getRecurrenceOccurrences } from "@/lib/recurrence";

// GET /api/events - Liste des événements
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
    const view = searchParams.get("view") || "month"; // day, week, month, year
    const dateStr = searchParams.get("date"); // Date de référence
    const includePartner = searchParams.get("includePartner") === "true";

    // Date de référence
    const referenceDate = dateStr ? new Date(dateStr) : new Date();
    if (Number.isNaN(referenceDate.getTime())) {
      return NextResponse.json({ error: "Date invalide" }, { status: 400 });
    }

    // Calculer la plage de dates selon la vue
    let startDate: Date;
    let endDate: Date;

    switch (view) {
      case "day":
        startDate = startOfDay(referenceDate);
        endDate = endOfDay(referenceDate);
        break;
      case "week":
        startDate = startOfWeek(referenceDate, { weekStartsOn: 1 });
        endDate = endOfWeek(referenceDate, { weekStartsOn: 1 });
        break;
      case "year":
        startDate = new Date(referenceDate.getFullYear(), 0, 1);
        endDate = new Date(referenceDate.getFullYear(), 11, 31, 23, 59, 59);
        break;
      case "month":
      default:
        // Pour la vue mois, inclure les jours adjacents visibles
        const monthStart = startOfMonth(referenceDate);
        const monthEnd = endOfMonth(referenceDate);
        startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
        endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });
        break;
    }

    // Construire la requête
    const userIds = [session.user.id];

    // Inclure les événements du partenaire si demandé
    if (includePartner && session.user.partnerId) {
      userIds.push(session.user.partnerId);
    }

    // Récupérer les événements non récurrents dans la plage
    const regularEvents = await prisma.event.findMany({
      where: {
        ownerId: { in: userIds },
        isRecurring: false,
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
      include: {
        category: true,
        reminders: { select: { time: true }, orderBy: { time: "asc" } },
        owner: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
      orderBy: { startDate: "asc" },
    });

    // Récupérer les événements récurrents (qui pourraient avoir des occurrences dans la plage)
    const recurringEvents = await prisma.event.findMany({
      where: {
        ownerId: { in: userIds },
        isRecurring: true,
        recurrenceRule: { not: null },
        OR: [
          { recurrenceEnd: null },
          { recurrenceEnd: { gte: startDate } },
        ],
        startDate: { lte: endDate },
      },
      include: {
        category: true,
        reminders: { select: { time: true }, orderBy: { time: "asc" } },
        owner: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    });

    // Expandre les événements récurrents en instances. seriesId / series*Date
    // permettent au formulaire de modifier la série (l'id d'une instance
    // n'existe pas en base).
    type CalendarItem = (typeof regularEvents)[number] & {
      seriesId?: string;
      seriesStartDate?: Date;
      seriesEndDate?: Date;
    };
    const expandedEvents: CalendarItem[] = [];

    for (const event of recurringEvents) {
      if (!event.recurrenceRule) continue;

      const occurrences = getRecurrenceOccurrences(
        event.recurrenceRule,
        event.startDate,
        startDate,
        endDate
      );

      const eventDuration = differenceInMilliseconds(event.endDate, event.startDate);

      for (const occurrence of occurrences) {
        expandedEvents.push({
          ...event,
          id: `${event.id}_${occurrence.getTime()}`, // ID unique pour chaque instance
          seriesId: event.id,
          seriesStartDate: event.startDate,
          seriesEndDate: event.endDate,
          startDate: occurrence,
          endDate: addMilliseconds(occurrence, eventDuration),
        });
      }
    }

    // Combiner tous les événements
    const allEvents: CalendarItem[] = [...regularEvents, ...expandedEvents].sort(
      (a, b) => a.startDate.getTime() - b.startDate.getTime()
    );

    // Filtrer les événements du partenaire selon leur visibilité
    const filteredEvents = allEvents.map((event) => {
      // Si c'est notre événement, tout afficher
      if (event.ownerId === session.user.id) {
        return event;
      }

      // Événement du partenaire - appliquer la visibilité (ses rappels restent les siens)
      switch (event.visibility) {
        case "SHARED":
          return { ...event, reminders: undefined }; // Tout visible
        case "BUSY_ONLY":
          return toBusyOnlyEvent(event);
        case "PRIVATE":
        default:
          return null; // Ne pas afficher
      }
    }).filter(Boolean);

    return NextResponse.json(filteredEvents);
  } catch (error) {
    console.error("Erreur GET /api/events:", error);
    return NextResponse.json(
      { error: "Erreur serveur" },
      { status: 500 }
    );
  }
}

// POST /api/events - Créer un événement
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Non autorisé" },
        { status: 401 }
      );
    }

    const body = await request.json();

    // Valider les données
    const validationResult = eventSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Données invalides", details: validationResult.error.flatten() },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    if (!(await canUseCategory(data.categoryId, session.user.id))) {
      return forbiddenCategory();
    }

    // Rappels : ceux du formulaire, sinon le rappel par défaut des paramètres
    let reminderTimes = data.reminders;
    if (reminderTimes === undefined) {
      const settings = await prisma.userSettings.findUnique({
        where: { userId: session.user.id },
        select: { reminderDefault: true },
      });
      const fallback = settings?.reminderDefault ?? 30;
      reminderTimes = fallback >= 0 ? [fallback] : [];
    }

    // Créer l'événement
    const event = await prisma.event.create({
      data: {
        ownerId: session.user.id,
        title: data.title,
        description: data.description,
        location: data.location,
        startDate: data.startDate,
        endDate: data.endDate,
        isAllDay: data.isAllDay,
        visibility: data.visibility,
        status: data.status,
        categoryId: data.categoryId,
        color: data.color,
        isRecurring: data.isRecurring,
        recurrenceRule: data.recurrenceRule,
        recurrenceEnd: data.recurrenceEnd,
        reminders: {
          create: [...new Set(reminderTimes)].map((time) => ({ time, type: "NOTIFICATION" as const })),
        },
      },
      include: {
        category: true,
        owner: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    });

    // Créer une entrée d'historique
    await prisma.eventHistory.create({
      data: {
        eventId: event.id,
        userId: session.user.id,
        action: "CREATED",
        changes: JSON.parse(JSON.stringify(data)),
      },
    });

    // Notifier le partenaire si l'événement est partagé
    if (data.visibility === "SHARED" && session.user.partnerId) {
      await notifyEventCreated(
        session.user.partnerId,
        event.title,
        event.id,
        session.user.name || "Votre partenaire"
      );
    }

    return NextResponse.json(event, { status: 201 });
  } catch (error) {
    console.error("Erreur POST /api/events:", error);
    return NextResponse.json(
      { error: "Erreur serveur" },
      { status: 500 }
    );
  }
}
