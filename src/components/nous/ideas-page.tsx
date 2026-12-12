"use client";

import { useEffect, useState } from "react";
import { IdeasView } from "./ideas-view";
import { api, type CoupleInfo } from "./shared";

// Page autonome de l'onglet « Idées » (barre du bas).
export function IdeasPage() {
  const [info, setInfo] = useState<CoupleInfo | null>(null);
  useEffect(() => {
    api<CoupleInfo>("/api/nous/context").then(setInfo).catch(() => setInfo(null));
  }, []);
  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div className="hidden md:block">
        <h1 className="text-2xl font-bold">Idées</h1>
        <p className="text-sm text-muted-foreground">Les sorties du moment à Paris, mises à jour chaque jour.</p>
      </div>
      <IdeasView info={info} onActivityAdded={() => {}} />
    </div>
  );
}
