import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MoiView } from "@/components/moi/moi-view";

export const metadata = { title: "Moi | Calendrier Couple" };

// Onglet « Moi » : profil, couple, réglages, thème, déconnexion.
export default async function MoiPage() {
  const session = await auth();
  const userId = session!.user!.id!;
  const [user, google] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, avatar: true, image: true, partner: { select: { name: true, currentStatus: true } } },
    }),
    prisma.googleCalendarLink.findUnique({ where: { userId }, select: { calendarName: true, lastError: true } }),
  ]);
  return (
    <MoiView
      name={user?.name ?? null}
      email={user?.email ?? null}
      avatar={user?.avatar ?? user?.image ?? null}
      partner={user?.partner ? { name: user.partner.name, status: user.partner.currentStatus } : null}
      google={google ? { calendarName: google.calendarName, error: Boolean(google.lastError) } : null}
    />
  );
}
