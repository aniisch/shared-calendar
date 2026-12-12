"use client";

import { cn } from "@/lib/utils";

// Petits éléments communs aux onglets de l'espace « Nous ».

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cn("shrink-0 min-h-9 px-3 rounded-full border text-sm", active ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted")}>
      {children}
    </button>
  );
}

export function Empty({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="text-sm text-muted-foreground text-center py-10 px-4 border border-dashed rounded-lg space-y-4">
      <p>{text}</p>
      {children}
    </div>
  );
}
