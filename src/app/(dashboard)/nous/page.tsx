import { NousView } from "@/components/nous/nous-view";

export const metadata = { title: "Nous | Calendrier Couple" };

// Espace « Nous » : remplace la page Notion du couple (semaine, surprise du
// mois, idées d'activités, réunions, sujets).
export default function NousPage() {
  return <NousView />;
}
