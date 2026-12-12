import { CalendarDays, Heart, Home, ListTodo, User, type LucideIcon } from "lucide-react";

// Les 5 entrées de l'app : barre d'onglets en bas (mobile), colonne à gauche (ordinateur).
export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Autres chemins qui rendent l'onglet actif */
  also?: string[];
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/accueil", label: "Accueil", icon: Home },
  { href: "/calendar", label: "Agenda", icon: CalendarDays },
  { href: "/nous", label: "Nous", icon: Heart },
  { href: "/todos", label: "Tâches", icon: ListTodo },
  { href: "/moi", label: "Moi", icon: User, also: ["/settings"] },
];

export function isActive(item: NavItem, pathname: string) {
  return [item.href, ...(item.also ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Titre affiché dans la barre du haut sur mobile. */
export function pageTitle(pathname: string): string {
  if (pathname.startsWith("/settings/")) {
    const titles: Record<string, string> = {
      profile: "Profil", appearance: "Apparence", notifications: "Notifications",
      categories: "Catégories", partner: "Partenaire", google: "Google Agenda",
    };
    return titles[pathname.split("/")[2]] ?? "Réglages";
  }
  return NAV_ITEMS.find((item) => isActive(item, pathname))?.label ?? "Calendrier Couple";
}
