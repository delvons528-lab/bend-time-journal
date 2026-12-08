import { addDays } from "date-fns";
import { Prisma } from "@/generated/prisma/client";
import { tradeListFilterSchema } from "@/lib/validation/schemas";

export type TradeSearchParams = Record<string, string | string[] | undefined>;

function value(params: TradeSearchParams, key: string) {
  const item = params[key];
  return Array.isArray(item) ? item[0] : item;
}

function calendarParts(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: read("year"), month: read("month"), day: read("day") };
}

function dateOnly(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? { year, month, day }
    : null;
}

function shiftCalendarDay(parts: { year: number; month: number; day: number }, amount: number) {
  const date = addDays(new Date(Date.UTC(parts.year, parts.month - 1, parts.day)), amount);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function startOfDateInTimezone(parts: { year: number; month: number; day: number }, timezone: string) {
  const targetWallTime = Date.UTC(parts.year, parts.month - 1, parts.day);
  let instant = targetWallTime;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const formatted = formatter.formatToParts(new Date(instant));
    const read = (type: string) => Number(formatted.find((part) => part.type === type)?.value);
    const localAsUtc = Date.UTC(read("year"), read("month") - 1, read("day"), read("hour"), read("minute"), read("second"));
    const adjustment = targetWallTime - localAsUtc;
    instant += adjustment;
    if (adjustment === 0) break;
  }
  return new Date(instant);
}

export function getTradeDateBounds(params: TradeSearchParams, timezone: string, now = new Date()) {
  const range = value(params, "range") ?? "month";
  if (range === "all") return null;

  let safeTimezone = timezone;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
  } catch {
    safeTimezone = "UTC";
  }

  let start: { year: number; month: number; day: number } | null = null;
  let end: { year: number; month: number; day: number } | null = null;
  const today = calendarParts(now, safeTimezone);

  if (range === "custom") {
    start = dateOnly(value(params, "from"));
    const to = dateOnly(value(params, "to"));
    if (!start || !to) return null;
    end = shiftCalendarDay(to, 1);
  } else if (range === "today") {
    start = today;
    end = shiftCalendarDay(today, 1);
  } else if (range === "week") {
    const weekday = new Date(Date.UTC(today.year, today.month - 1, today.day)).getUTCDay();
    start = shiftCalendarDay(today, -((weekday + 6) % 7));
    end = shiftCalendarDay(start, 7);
  } else if (range === "month") {
    start = { year: today.year, month: today.month, day: 1 };
    end = today.month === 12 ? { year: today.year + 1, month: 1, day: 1 } : { year: today.year, month: today.month + 1, day: 1 };
  } else if (range === "30d") {
    start = shiftCalendarDay(today, -29);
    end = shiftCalendarDay(today, 1);
  } else if (range === "year") {
    start = { year: today.year, month: 1, day: 1 };
    end = { year: today.year + 1, month: 1, day: 1 };
  } else {
    return null;
  }

  return { gte: startOfDateInTimezone(start, safeTimezone), lt: startOfDateInTimezone(end, safeTimezone) };
}

export function parseTradeFilters(params: TradeSearchParams) {
  const raw = {
    q: value(params, "q") ?? "",
    direction: value(params, "direction") || undefined,
    session: value(params, "session") || undefined,
    setupId: value(params, "setupId") || undefined,
    exitReason: value(params, "exitReason") || undefined,
    mistakeTagId: value(params, "mistakeTagId") || undefined,
    outcome: value(params, "outcome") || undefined,
    planFollowed: value(params, "planFollowed") || undefined,
    sort: value(params, "sort") || "entryAt",
    order: value(params, "order") || "desc",
    page: value(params, "page") || "1",
  };
  const parsed = tradeListFilterSchema.safeParse(raw);
  return parsed.success ? parsed.data : tradeListFilterSchema.parse({});
}

export function buildTradeWhere(
  userId: string,
  params: TradeSearchParams,
  timezone: string,
  defaultAccountId: string | null,
): Prisma.TradeWhereInput {
  const filters = parseTradeFilters(params);
  const accountId = value(params, "account") ?? defaultAccountId ?? "all";
  const dateBounds = getTradeDateBounds(params, timezone);
  const where: Prisma.TradeWhereInput = {
    account: { is: { userId } },
    ...(accountId !== "all" ? { accountId } : {}),
    ...(dateBounds ? { entryAt: dateBounds } : {}),
    ...(filters.direction ? { direction: filters.direction } : {}),
    ...(filters.session ? { session: filters.session } : {}),
    ...(filters.setupId ? { setup: { is: { id: filters.setupId, userId } } } : {}),
    ...(filters.exitReason ? { exitReason: filters.exitReason } : {}),
    ...(filters.mistakeTagId ? { mistakeTags: { some: { tagId: filters.mistakeTagId, tag: { is: { userId } } } } } : {}),
    ...(filters.outcome === "win" ? { netPnl: { gt: 0 } } : {}),
    ...(filters.outcome === "loss" ? { netPnl: { lt: 0 } } : {}),
    ...(filters.outcome === "breakeven" ? { netPnl: 0 } : {}),
    ...(filters.outcome === "open" ? { netPnl: null } : {}),
    ...(filters.planFollowed === "yes" ? { planFollowed: true } : {}),
    ...(filters.planFollowed === "no" ? { planFollowed: false } : {}),
    ...(filters.q ? {
      OR: [
        { symbol: { contains: filters.q } },
        { preTradeThesis: { contains: filters.q } },
        { postTradeNotes: { contains: filters.q } },
      ],
    } : {}),
  };
  return where;
}

export function searchParamsToQuery(params: TradeSearchParams) {
  const query = new URLSearchParams();
  for (const [key, item] of Object.entries(params)) {
    if (typeof item === "string" && item) query.set(key, item);
  }
  return query;
}
