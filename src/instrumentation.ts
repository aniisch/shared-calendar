// Démarrage du serveur Next.js (une fois par process) : lance l'envoi des
// rappels. Seulement côté Node (pas Edge). REMINDERS_WORKER=off le désactive.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startReminderWorker } = await import("./lib/reminder-worker");
    startReminderWorker();
  }
}
