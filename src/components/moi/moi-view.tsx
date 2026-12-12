"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import {
  Bell, CalendarSync, ChevronRight, Heart, LogOut, Monitor, Moon, Palette, Sun, Tags, User,
  type LucideIcon,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { STATUS } from "@/components/home/status";

interface Props {
  name: string | null;
  email: string | null;
  avatar: string | null;
  partner: { name: string | null; status: string } | null;
  google: { calendarName: string | null; error: boolean } | null;
}

function Row({ href, icon: Icon, label, detail, warn }: { href: string; icon: LucideIcon; label: string; detail?: string | null; warn?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3.5 hover:bg-muted/60 active:bg-muted">
      <Icon className="h-5 w-5 text-muted-foreground" />
      <span className="flex-1 font-medium">{label}</span>
      {detail && <span className={cn("text-sm truncate max-w-[45%]", warn ? "text-destructive" : "text-muted-foreground")}>{detail}</span>}
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h2 className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h2>
      <div className="rounded-xl border bg-card divide-y overflow-hidden">{children}</div>
    </section>
  );
}

const THEMES = [
  { value: "light", label: "Clair", icon: Sun },
  { value: "dark", label: "Sombre", icon: Moon },
  { value: "system", label: "Auto", icon: Monitor },
] as const;

export function MoiView({ name, email, avatar, partner, google }: Props) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => queueMicrotask(() => setMounted(true)), []);
  const initials = (name ?? email ?? "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const status = partner ? STATUS[partner.status] ?? STATUS.OFFLINE : null;

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <Link href="/settings/profile" className="flex items-center gap-4 rounded-xl border bg-card p-4 hover:bg-muted/60">
        <Avatar className="h-14 w-14">
          {avatar && <AvatarImage src={avatar} alt="" />}
          <AvatarFallback className="bg-primary/15 text-primary text-lg font-semibold">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold truncate">{name ?? "Mon profil"}</p>
          <p className="text-sm text-muted-foreground truncate">{email}</p>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </Link>

      <Group title="Couple">
        <Row href="/settings/partner" icon={Heart} label="Partenaire"
          detail={partner ? `${partner.name ?? "Lié"}${status ? ` · ${status.label}` : ""}` : "Inviter"} />
        <Row href="/settings/google" icon={CalendarSync} label="Google Agenda"
          detail={google ? (google.error ? "À reconnecter" : google.calendarName ?? "Agenda à choisir") : "Non connecté"} warn={google?.error} />
      </Group>

      <Group title="Réglages">
        <Row href="/settings/notifications" icon={Bell} label="Notifications et rappels" />
        <Row href="/settings/categories" icon={Tags} label="Catégories" />
        <Row href="/settings/appearance" icon={Palette} label="Apparence" />
        <Row href="/settings/profile" icon={User} label="Profil" />
      </Group>

      <Group title="Thème">
        <div className="grid grid-cols-3 gap-1 p-1.5">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <button key={value} onClick={() => setTheme(value)} aria-pressed={mounted && theme === value}
              className={cn("flex flex-col items-center gap-1 rounded-lg py-2.5 text-sm",
                mounted && theme === value ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-muted")}>
              <Icon className="h-5 w-5" />{label}
            </button>
          ))}
        </div>
      </Group>

      <Button variant="outline" className="w-full text-destructive hover:text-destructive" onClick={() => signOut({ callbackUrl: "/login" })}>
        <LogOut className="h-4 w-4 mr-2" />Se déconnecter
      </Button>
    </div>
  );
}
