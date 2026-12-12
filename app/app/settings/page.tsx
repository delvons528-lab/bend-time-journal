import { notFound } from "next/navigation";
import { SettingsManager } from "@/components/app/settings-manager";
import { requireUserId } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export default async function SettingsPage() {
  const userId = await requireUserId();
  const [user, tags, accountCount, tradeCount] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { email: true, timezone: true, baseCurrency: true, riskUnit: true, defaultRisk: true, passwordHash: true } }),
    prisma.tag.findMany({ where: { userId }, select: { id: true, name: true, type: true, position: true }, orderBy: [{ type: "asc" }, { position: "asc" }, { name: "asc" }] }),
    prisma.tradingAccount.count({ where: { userId } }),
    prisma.trade.count({ where: { account: { is: { userId } } } }),
  ]);
  if (!user) notFound();

  return <SettingsManager
    email={user.email ?? ""}
    hasPassword={Boolean(user.passwordHash)}
    preferences={{ timezone: user.timezone, baseCurrency: user.baseCurrency, riskUnit: user.riskUnit, defaultRisk: user.defaultRisk }}
    tags={tags}
    accountCount={accountCount}
    tradeCount={tradeCount}
  />;
}
