import webpush from "web-push";
import { prisma } from "@/lib/prisma";

// Envoi de notifications Web Push (rappels, activité du partenaire).
// Les clés VAPID sont dans .env / .env.production ; la clé privée ne quitte
// jamais le serveur.

let configured = false;
function ensureConfigured(): boolean {
  if (configured) return true;
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) {
    console.warn("[push] clés VAPID absentes : notifications push désactivées");
    return false;
  }
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  configured = true;
  return true;
}

export function getVapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY ?? null;
}

// Le serveur envoie une requête à l'endpoint fourni par le navigateur : on
// n'accepte que les services push connus (sinon un compte connecté pourrait
// faire appeler n'importe quelle adresse par le serveur, SSRF).
const PUSH_HOSTS = [
  /^web\.push\.apple\.com$/,
  /(^|\.)push\.apple\.com$/,
  /^fcm\.googleapis\.com$/,
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /(^|\.)notify\.windows\.com$/,
];

export function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === "https:" &&
      url.port === "" &&
      url.username === "" &&
      PUSH_HOSTS.some((re) => re.test(url.hostname))
    );
  } catch {
    return false;
  }
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string; // page ouverte au toucher de la notification
  tag?: string; // une notification avec le même tag remplace la précédente
}

/**
 * Envoie une notification à tous les appareils d'un utilisateur.
 * Les abonnements expirés (404/410) sont supprimés. Retourne le nombre
 * d'appareils atteints.
 */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
  if (!ensureConfigured()) return 0;

  const subscriptions = await prisma.pushSubscription.findMany({ where: { userId } });
  let delivered = 0;

  await Promise.all(
    subscriptions.map(async (sub) => {
      if (!isAllowedPushEndpoint(sub.endpoint)) {
        await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
        return;
      }
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60, urgency: "high" }
        );
        delivered += 1;
        await prisma.pushSubscription.update({
          where: { id: sub.id },
          data: { lastUsedAt: new Date() },
        });
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          // Appareil désabonné ou app supprimée
          await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
        } else {
          console.error("[push] échec d'envoi", status ?? error);
        }
      }
    })
  );

  return delivered;
}
