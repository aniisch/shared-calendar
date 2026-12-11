"use client";

import { useEffect, useState } from "react";
import { BellRing, Loader2, Smartphone } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type State =
  | "checking"
  | "insecure" // pas de HTTPS : les navigateurs refusent le push
  | "install" // iPhone dans Safari : il faut d'abord ajouter l'app à l'écran d'accueil
  | "unsupported"
  | "denied"
  | "off"
  | "on";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

async function detectState(): Promise<State> {
  if (!window.isSecureContext) return "insecure";
  if (isIos() && !isStandalone()) return "install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  return subscription ? "on" : "off";
}

export function DevicePushCard() {
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    detectState()
      .catch((): State => "unsupported")
      .then((next) => {
        if (!cancelled) setState(next);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = async () => {
    setBusy(true);
    try {
      // Doit venir d'un geste de l'utilisateur (règle iOS)
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const keyResponse = await fetch("/api/push/key");
      if (!keyResponse.ok) throw new Error("clé indisponible");
      const { publicKey } = await keyResponse.json();

      const registration = await navigator.serviceWorker.ready;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));

      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      setState("on");
      toast.success("Notifications activées sur cet appareil");
    } catch (error) {
      console.error(error);
      toast.error("Impossible d'activer les notifications sur cet appareil");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe();
      }
      setState("off");
      toast.success("Notifications désactivées sur cet appareil");
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/push/test", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (data.delivered > 0) toast.success(`Notification envoyée (${data.delivered} appareil${data.delivered > 1 ? "s" : ""})`);
      else toast.error("Aucun appareil n'a reçu la notification");
    } catch {
      toast.error("Échec de l'envoi du test");
    } finally {
      setBusy(false);
    }
  };

  const messages: Record<State, string> = {
    checking: "Vérification…",
    insecure:
      "Les notifications ne fonctionnent qu'en HTTPS : elles seront disponibles une fois l'app en ligne sur son adresse sécurisée.",
    install:
      "Sur iPhone, ajoutez d'abord l'app à l'écran d'accueil : bouton Partager de Safari, puis « Sur l'écran d'accueil ». Ouvrez-la depuis son icône et revenez ici.",
    unsupported: "Ce navigateur ne prend pas en charge les notifications push.",
    denied:
      "Les notifications sont bloquées pour cette app. Autorisez-les dans Réglages › Notifications › Calendrier, puis revenez ici.",
    off: "Recevez vos rappels et l'activité de votre partenaire sur cet appareil.",
    on: "Cet appareil reçoit les rappels et l'activité de votre partenaire.",
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone className="h-5 w-5" />
          Notifications sur cet appareil
        </CardTitle>
        <CardDescription>{messages[state]}</CardDescription>
      </CardHeader>
      {(state === "off" || state === "on") && (
        <CardContent className="flex flex-wrap gap-2">
          {state === "off" ? (
            <Button onClick={enable} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <BellRing className="h-4 w-4 mr-2" />}
              Activer les notifications
            </Button>
          ) : (
            <>
              <Button onClick={test} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <BellRing className="h-4 w-4 mr-2" />}
                Envoyer un test
              </Button>
              <Button variant="outline" onClick={disable} disabled={busy}>
                Désactiver sur cet appareil
              </Button>
            </>
          )}
        </CardContent>
      )}
    </Card>
  );
}
