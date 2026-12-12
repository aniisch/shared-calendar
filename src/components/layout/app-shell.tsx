"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import { NotificationBell } from "@/components/notifications";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, isActive, pageTitle } from "./nav";

// Coquille de l'app connectée :
// - mobile : barre du haut (logo, titre, cloche) + barre d'onglets en bas ;
// - ordinateur : colonne à gauche (logo, onglets, cloche).
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const inSettings = pathname.startsWith("/settings/");

  return (
    <div className="min-h-dvh bg-background md:flex">
      {/* Colonne de gauche (ordinateur) */}
      <aside className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:border-r md:h-dvh md:sticky md:top-0 p-4 gap-6">
        <div className="flex items-center justify-between">
          <Link href="/accueil" className="flex items-center gap-2 font-semibold">
            <Image src="/icons/icon-192.png" alt="" width={32} height={32} className="rounded-lg" />
            Calendrier Couple
          </Link>
          <NotificationBell />
        </div>
        <nav className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item, pathname);
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex-1 min-w-0">
        {/* Barre du haut (mobile) */}
        <header className="md:hidden sticky top-0 z-40 border-b bg-background/90 backdrop-blur pt-[env(safe-area-inset-top)]">
          <div className="flex h-14 items-center gap-2 px-3">
            {inSettings ? (
              <Link href="/moi" className="flex items-center -ml-1 p-1 text-primary" aria-label="Retour à Moi">
                <ChevronLeft className="h-6 w-6" />
              </Link>
            ) : (
              <Link href="/accueil" aria-label="Accueil">
                <Image src="/icons/icon-192.png" alt="" width={30} height={30} className="rounded-lg" />
              </Link>
            )}
            <h1 className="flex-1 truncate text-lg font-semibold">{pageTitle(pathname)}</h1>
            <NotificationBell />
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl px-3 sm:px-6 py-4 sm:py-6 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-8 min-w-0 overflow-x-clip">
          {children}
        </main>
      </div>

      {/* Barre d'onglets (mobile) */}
      <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur pb-[env(safe-area-inset-bottom)]" aria-label="Navigation">
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item, pathname);
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                className={cn("flex flex-col items-center justify-center gap-0.5 h-16 text-[11px] font-medium",
                  active ? "text-primary" : "text-muted-foreground")}>
                <Icon className={cn("h-6 w-6", active && item.href === "/nous" && "fill-current")} strokeWidth={active ? 2.4 : 2} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
