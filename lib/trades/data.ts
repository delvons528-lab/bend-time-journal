import "server-only";
import { notFound, redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { requireUserId } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { calculateTradeMetrics } from "@/lib/calculations";
import { buildTradeWhere, parseTradeFilters, type TradeSearchParams } from "@/lib/trades/query";

const tradeRelations = {
  account: { select: { id: true, name: true, currency: true } },
  setup: { select: { id: true, name: true } },
  mistakeTags: { include: { tag: { select: { id: true, name: true } } } },
} as const;

function orderByFor(sort: string, direction: "asc" | "desc"): Prisma.TradeOrderByWithRelationInput {
  const options: Record<string, Prisma.TradeOrderByWithRelationInput> = {
    entryAt: { entryAt: direction },
    symbol: { symbol: direction },
    direction: { direction },
    session: { session: direction },
    setup: { setup: { name: direction } },
    netPnl: { netPnl: direction },
    exitReason: { exitReason: direction },
    planFollowed: { planFollowed: direction },
    executionRating: { executionRating: direction },
  };
  return options[sort] ?? { entryAt: direction };
}

function sortByRMultiple<T extends Parameters<typeof calculateTradeMetrics>[0] & { id: string }>(rows: T[], direction: "asc" | "desc") {
  return [...rows].sort((left, right) => {
    const a = calculateTradeMetrics(left).rMultiple;
    const b = calculateTradeMetrics(right).rMultiple;
    if (a == null && b == null) return left.entryAt.getTime() - right.entryAt.getTime();
    if (a == null) return 1;
    if (b == null) return -1;
    const order = direction === "asc" ? 1 : -1;
    return (a - b) * order || left.entryAt.getTime() - right.entryAt.getTime();
  });
}

async function ownedWorkspaceUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, timezone: true, defaultAccountId: true, baseCurrency: true },
  });
  if (!user) redirect("/login");
  return user;
}

export async function getTradeListPageData(params: TradeSearchParams) {
  const userId = await requireUserId();
  const user = await ownedWorkspaceUser(userId);
  const filters = parseTradeFilters(params);
  const where = buildTradeWhere(userId, params, user.timezone, user.defaultAccountId);
  const [total, setups, mistakeTags, emotionTags, exitReasonRows] = await Promise.all([
    prisma.trade.count({ where }),
    prisma.playbookSetup.findMany({ where: { userId, isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.tag.findMany({ where: { userId, type: "Mistake" }, select: { id: true, name: true }, orderBy: { position: "asc" } }),
    prisma.tag.findMany({ where: { userId, type: "Emotion" }, select: { id: true, name: true }, orderBy: { position: "asc" } }),
    prisma.trade.findMany({ where: { account: { is: { userId } }, exitReason: { not: null } }, select: { exitReason: true }, distinct: ["exitReason"], orderBy: { exitReason: "asc" } }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / 25));
  const page = Math.min(filters.page, pageCount);
  let trades;
  if (filters.sort === "rMultiple") {
    const sorted = sortByRMultiple(
      await prisma.trade.findMany({ where, include: tradeRelations, orderBy: { entryAt: "desc" } }),
      filters.order,
    );
    trades = sorted.slice((page - 1) * 25, page * 25);
  } else {
    trades = await prisma.trade.findMany({
      where,
      include: tradeRelations,
      orderBy: orderByFor(filters.sort, filters.order),
      skip: (page - 1) * 25,
      take: 25,
    });
  }
  return {
    userId,
    user,
    filters: { ...filters, page },
    trades,
    total,
    pageCount,
    setups,
    mistakeTags,
    emotionTags,
    exitReasons: exitReasonRows.flatMap((item) => item.exitReason ? [item.exitReason] : []),
  };
}

export async function getAllFilteredTrades(params: TradeSearchParams) {
  const userId = await requireUserId();
  const user = await ownedWorkspaceUser(userId);
  const filters = parseTradeFilters(params);
  const where = buildTradeWhere(userId, params, user.timezone, user.defaultAccountId);
  const rows = await prisma.trade.findMany({
    where,
    include: tradeRelations,
    orderBy: filters.sort === "setup" ? { setup: { name: filters.order } } : orderByFor(filters.sort, filters.order),
  });
  return filters.sort === "rMultiple" ? sortByRMultiple(rows, filters.order) : rows;
}

export async function getTradeForEdit(id: string) {
  const userId = await requireUserId();
  const [trade, accounts, setups, mistakeTags, emotionTags] = await Promise.all([
    prisma.trade.findFirst({ where: { id, account: { is: { userId } } }, include: { ...tradeRelations, setup: { include: { entryCriteria: { orderBy: { position: "asc" } } } } } }),
    prisma.tradingAccount.findMany({ where: { userId }, select: { id: true, name: true, currency: true, isArchived: true }, orderBy: { createdAt: "asc" } }),
    prisma.playbookSetup.findMany({ where: { userId }, select: { id: true, name: true, entryCriteria: { select: { id: true, label: true, position: true }, orderBy: { position: "asc" } } }, orderBy: { name: "asc" } }),
    prisma.tag.findMany({ where: { userId, type: "Mistake" }, select: { id: true, name: true }, orderBy: { position: "asc" } }),
    prisma.tag.findMany({ where: { userId, type: "Emotion" }, select: { id: true, name: true }, orderBy: { position: "asc" } }),
  ]);
  if (!trade) notFound();
  return { trade, accounts, setups, mistakeTags, emotionTags };
}

export async function getTradeCaseData(id: string, params: TradeSearchParams) {
  const userId = await requireUserId();
  const user = await ownedWorkspaceUser(userId);
  const trade = await prisma.trade.findFirst({ where: { id, account: { is: { userId } } }, include: {
    account: { select: { id: true, name: true, currency: true } },
    setup: { include: { entryCriteria: { orderBy: { position: "asc" } } } },
    mistakeTags: { include: { tag: { select: { id: true, name: true, type: true } } } },
  } });
  if (!trade) notFound();
  const listWhere = buildTradeWhere(userId, params, user.timezone, user.defaultAccountId);
  const neighbors = await prisma.trade.findMany({ where: listWhere, select: { id: true, entryAt: true }, orderBy: [{ entryAt: "asc" }, { id: "asc" }] });
  const index = neighbors.findIndex((item) => item.id === trade.id);
  return {
    trade,
    timezone: user.timezone,
    previousId: index > 0 ? neighbors[index - 1]?.id ?? null : null,
    nextId: index >= 0 ? neighbors[index + 1]?.id ?? null : null,
  };
}
