import type { MetadataRoute } from "next";

// Manifest de l'app installable (« Sur l'écran d'accueil » sur iPhone).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Calendrier Couple",
    short_name: "Calendrier",
    description: "Notre calendrier partagé",
    lang: "fr",
    start_url: "/calendar",
    scope: "/",
    display: "standalone",
    background_color: "#1a2738",
    theme_color: "#e05f46",
    // Partage vers l'app (Android) : ouvre une nouvelle activité avec le lien.
    // Safari iOS ne le gère pas : passer par un Raccourci qui ouvre /nous?url=…
    share_target: { action: "/nous", method: "GET", params: { title: "title", text: "text", url: "url" } },
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
