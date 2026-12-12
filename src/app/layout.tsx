import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { SessionProvider } from "@/components/providers/session-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import { Toaster } from "@/components/ui/sonner";
import { ServiceWorkerRegister } from "@/components/providers/service-worker-register";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Calendrier Couple | Notre espace partagé",
  description:
    "Calendrier partagé pour couple - Gérez vos événements, tâches et planning ensemble",
  keywords: ["calendrier", "couple", "partagé", "planning", "événements"],
  authors: [{ name: "Shared Calendar" }],
  openGraph: {
    title: "Calendrier Couple",
    description: "Notre espace partagé pour organiser notre vie ensemble",
    type: "website",
  },
  // App installée sur l'écran d'accueil de l'iPhone (requis pour les notifications iOS)
  appleWebApp: {
    capable: true,
    title: "Calendrier",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  // Plein écran sur iPhone : la barre d'onglets gère la zone du bas (safe-area)
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <SessionProvider>
          <QueryProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange
            >
              {children}
              <Toaster richColors position="top-right" />
              <ServiceWorkerRegister />
            </ThemeProvider>
          </QueryProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
