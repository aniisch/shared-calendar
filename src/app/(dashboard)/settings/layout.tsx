"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";

// Réglages : on y arrive depuis l'onglet « Moi », qui sert de menu.
// Sur mobile, le retour est dans la barre du haut ; sur ordinateur, ici.
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <Link href="/moi" className="hidden md:inline-flex items-center text-sm text-primary">
        <ChevronLeft className="h-4 w-4" />Moi
      </Link>
      {children}
    </div>
  );
}
