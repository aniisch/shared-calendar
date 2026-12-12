// Démarrage du serveur Next.js (une fois par process), côté Node seulement :
// - envoi des rappels (REMINDERS_WORKER=off le désactive) ;
// - récupération quotidienne des idées du moment (IDEAS_FETCH=off la désactive).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startReminderWorker } = await import("./lib/reminder-worker");
    startReminderWorker();
    const { startIdeasWorker } = await import("./lib/ideas");
    startIdeasWorker();
  }
}
