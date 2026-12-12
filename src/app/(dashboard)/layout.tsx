import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  // Avatar perso (réglages) sinon photo Google
  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { name: true, avatar: true, image: true } });
  const user = { name: me?.name ?? session.user.name ?? null, image: me?.avatar ?? me?.image ?? null };

  return <AppShell user={user}>{children}</AppShell>;
}
