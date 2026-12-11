import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendPushToUser } from "@/lib/push";
import { createNotification } from "@/lib/notifications";
import { getRecurrenceOccurrences } from "@/lib/recurrence";

// Envoi des rappels d'événements, chaque minute, dans le process Next.js
// (démarré par src/instrumentation.ts ; une seule instance PM2).
//
// Un rappel "time" minutes avant une occurrence part quand
//   occurrence - time ∈ ]now - GRACE, now]
// GRACE couvre un redémarrage ou une minute sautée ; un rappel plus en retard
// que ça n'est plus envoyé (inutile de prévenir après coup).
// ReminderDelivery (unique reminderId + occurrenceStart) garantit un seul envoi.

const TICK_MS = 60 * 1000;
const GRACE_MS = 15 * 60 * 1000;
const MAX_REMINDER_MIN = 7 * 24 * 60; // 1 semaine, voir REMINDER_PRESETS

const TZ = "Europe/Paris";
const timeFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });

function describeDelay(minutes: number): string {
  if (minutes === 0) return "Maintenant";
  if (minutes < 60) return `Dans ${minutes} min`;
  if (minutes < 24 * 60) return `Dans ${minutes / 60} h`;
  const days = minutes / (24 * 60);
  return days === 7 ? "Dans une semaine" : `Dans ${days} jour${days > 1 ? "s" : ""}`;
}

/** Journée entière : « Aujourd'hui », « Demain », « Dans 3 jours » (jours calendaires, heure de Paris). */
function describeDayDelay(occurrence: Date, now: Date): string {
  const key = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // AAAA-MM-JJ
  const days = Math.round((Date.parse(key(occurrence)) - Date.parse(key(now))) / (24 * 60 * 60 * 1000));
  if (days <= 0) return "Aujourd'hui";
  if (days === 1) return "Demain";
  return days === 7 ? "Dans une semaine" : `Dans ${days} jours`;
}

type ReminderWithEvent = Prisma.ReminderGetPayload<{
  include: { event: { include: { owner: { select: { id: true; partnerId: true } } } } };
}>;

/** Occurrences de l'événement dont le rappel est dû maintenant. */
function dueOccurrences(reminder: ReminderWithEvent, now: Date): Date[] {
  const { event } = reminder;
  const offset = reminder.time * 60 * 1000;
  // occurrence ∈ ]now - GRACE + offset, now + offset]
  const from = new Date(now.getTime() - GRACE_MS + offset);
  const to = new Date(now.getTime() + offset);

  if (event.isRecurring && event.recurrenceRule) {
    return getRecurrenceOccurrences(event.recurrenceRule, event.startDate, from, to, 5).filter(
      (d) => d.getTime() > from.getTime()
    );
  }
  const start = event.startDate.getTime();
  return start > from.getTime() && start <= to.getTime() ? [event.startDate] : [];
}

export async function processDueReminders(now = new Date()): Promise<number> {
  const horizon = new Date(now.getTime() + MAX_REMINDER_MIN * 60 * 1000 + GRACE_MS);
  const past = new Date(now.getTime() - GRACE_MS);

  const reminders = await prisma.reminder.findMany({
    where: {
      event: {
        OR: [
          { isRecurring: false, startDate: { gt: past, lte: horizon } },
          {
            isRecurring: true,
            startDate: { lte: horizon },
            OR: [{ recurrenceEnd: null }, { recurrenceEnd: { gte: past } }],
          },
        ],
      },
    },
    include: { event: { include: { owner: { select: { id: true, partnerId: true } } } } },
  });

  let sent = 0;
  for (const reminder of reminders) {
    for (const occurrence of dueOccurrences(reminder, now)) {
      const already = await prisma.reminderDelivery.findUnique({
        where: { reminderId_occurrenceStart: { reminderId: reminder.id, occurrenceStart: occurrence } },
        select: { id: true },
      });
      if (already) continue;

      // Réserver l'envoi avant d'envoyer : si deux passages se chevauchent,
      // la contrainte unique n'en laisse passer qu'un.
      try {
        await prisma.reminderDelivery.create({
          data: { reminderId: reminder.id, occurrenceStart: occurrence },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
        throw error;
      }

      const { event } = reminder;
      // Le propriétaire, et le partenaire si l'événement est partagé
      const recipients = [event.owner.id];
      if (event.visibility === "SHARED" && event.owner.partnerId) recipients.push(event.owner.partnerId);

      const when = event.isAllDay
        ? dayFmt.format(occurrence)
        : `${dayFmt.format(occurrence)} à ${timeFmt.format(occurrence)}`;
      const delay = event.isAllDay ? describeDayDelay(occurrence, now) : describeDelay(reminder.time);
      const body = [delay, when, event.location].filter(Boolean).join(" · ");

      for (const userId of recipients) {
        const settings = await prisma.userSettings.findUnique({
          where: { userId },
          select: { pushNotifications: true },
        });
        await createNotification({
          userId,
          type: "EVENT_REMINDER",
          title: event.title,
          message: body,
          eventId: event.id,
          push: false, // envoyé juste en dessous, avec un tag propre au rappel
        });
        if (settings?.pushNotifications !== false) {
          await sendPushToUser(userId, {
            title: event.title,
            body,
            url: "/calendar",
            tag: `reminder-${reminder.id}-${occurrence.getTime()}`,
          });
        }
      }

      if (!event.isRecurring) {
        await prisma.reminder.update({ where: { id: reminder.id }, data: { sent: true, sentAt: new Date() } });
      }
      sent += 1;
    }
  }
  return sent;
}

declare global {
  var __reminderWorker: NodeJS.Timeout | undefined;
}

export function startReminderWorker() {
  if (process.env.REMINDERS_WORKER === "off" || globalThis.__reminderWorker) return;

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const n = await processDueReminders();
      if (n > 0) console.log(`[rappels] ${n} rappel(s) envoyé(s)`);
    } catch (error) {
      console.error("[rappels] erreur", error);
    } finally {
      running = false;
    }
  };

  globalThis.__reminderWorker = setInterval(tick, TICK_MS);
  setTimeout(tick, 5000);
  console.log("[rappels] vérification chaque minute");
}
