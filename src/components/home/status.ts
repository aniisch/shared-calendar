// Statuts de disponibilité affichés pour le/la partenaire.
export const STATUS: Record<string, { label: string; dot: string }> = {
  AVAILABLE: { label: "Disponible", dot: "bg-green-500" },
  BUSY: { label: "Occupé·e", dot: "bg-red-500" },
  OUT_OF_FRANCE: { label: "À l'étranger", dot: "bg-orange-500" },
  DO_NOT_DISTURB: { label: "Ne pas déranger", dot: "bg-purple-500" },
  OFFLINE: { label: "Hors ligne", dot: "bg-gray-400" },
};
