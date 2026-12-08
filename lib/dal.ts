import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import type { AccountOption, AppUser } from "@/types";

export async function requireUserId() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return session.user.id;
}

export async function getCurrentUser(): Promise<AppUser> {
  const userId = await requireUserId();
  const user = await prisma.user.findFirst({
    where: { id: userId },
    select: { id: true, name: true, email: true, image: true, timezone: true, baseCurrency: true, defaultAccountId: true },
  });
  if (!user) redirect("/login");
  return {
    ...user,
    name: user.name ?? "Trader",
    email: user.email ?? "",
  };
}

export async function getAppShellData(): Promise<{ user: AppUser; accounts: AccountOption[] }> {
  const userId = await requireUserId();
  const [user, accounts] = await Promise.all([
    prisma.user.findFirst({
      where: { id: userId },
      select: { id: true, name: true, email: true, image: true, timezone: true, baseCurrency: true, defaultAccountId: true },
    }),
    prisma.tradingAccount.findMany({
      where: { userId, isArchived: false },
      select: { id: true, name: true, type: true, currency: true, startingBalance: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  if (!user) redirect("/login");
  return {
    user: { ...user, name: user.name ?? "Trader", email: user.email ?? "" },
    accounts,
  };
}

export async function getCurrentUserAccounts(): Promise<AccountOption[]> {
  const userId = await requireUserId();
  return prisma.tradingAccount.findMany({
    where: { userId, isArchived: false },
    select: { id: true, name: true, type: true, currency: true, startingBalance: true },
    orderBy: { createdAt: "asc" },
  });
}
