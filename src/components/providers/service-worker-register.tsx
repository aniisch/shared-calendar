"use client";

import { useEffect } from "react";

// Enregistre le service worker (notifications push). Les navigateurs ne
// l'acceptent qu'en HTTPS (ou sur localhost).
export function ServiceWorkerRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
        console.error("Service worker non enregistré :", error);
      });
    }
  }, []);
  return null;
}
