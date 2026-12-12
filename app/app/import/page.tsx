import { ImportManager } from "@/components/app/import-manager";
import { requireUserId } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export default async function ImportPage() {
  const userId = await requireUserId();
  const [user, accountRows, closedTrades, templates, batches, setups, emotionTags] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { defaultRisk: true, riskUnit: true, timezone: true } }),
    prisma.tradingAccount.findMany({ where: { userId, isArchived: false }, select: { id: true, name: true, broker: true, currency: true, startingBalance: true }, orderBy: { createdAt: "asc" } }),
    prisma.trade.findMany({ where: { account: { is: { userId, isArchived: false } }, exitAt: { not: null } }, select: { accountId: true, netPnl: true } }),
    prisma.importMappingTemplate.findMany({ where: { userId }, select: { id: true, broker: true, mappingJson: true, updatedAt: true }, orderBy: { broker: "asc" } }),
    prisma.importBatch.findMany({ where: { userId }, include: { account: { select: { name: true, currency: true } } }, orderBy: { importedAt: "desc" }, take: 20 }),
    prisma.playbookSetup.findMany({ where: { userId, isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.tag.findMany({ where: { userId, type: "Emotion" }, select: { name: true }, orderBy: { position: "asc" } }),
  ]);
  const realizedPnl = new Map<string, number>();
  for (const trade of closedTrades) if (trade.netPnl !== null) realizedPnl.set(trade.accountId, (realizedPnl.get(trade.accountId) ?? 0) + trade.netPnl);
  const accounts = accountRows.map((account) => ({ ...account, riskBalance: account.startingBalance + (realizedPnl.get(account.id) ?? 0) }));

  return <ImportManager
    accounts={accounts}
    templates={templates}
    batches={batches}
    setups={setups}
    emotions={emotionTags.map((tag) => tag.name)}
    defaultRisk={user?.defaultRisk ?? 100}
    riskUnit={user?.riskUnit === "PERCENT" ? "PERCENT" : "USD"}
    timezone={user?.timezone ?? "UTC"}
  />;
}
