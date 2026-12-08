import { describe, expect, it } from "vitest";
import {
  calculateAggregateMetrics,
  calculateNetPnl,
  calculateTradeMetrics,
  formatTradeDuration,
  type AggregateTradeInput,
  type TradeCalculationInput,
} from "./calculations";

const entryAt = new Date("2026-06-09T08:00:00.000Z");

function makeTrade(overrides: Partial<TradeCalculationInput> = {}): TradeCalculationInput {
  return {
    id: "trade-1",
    direction: "Long",
    entryAt,
    exitAt: new Date("2026-06-09T10:14:00.000Z"),
    plannedEntry: 100,
    actualEntry: 100,
    stopLoss: 95,
    takeProfit: 105,
    actualExit: 102,
    initialRisk: 10,
    grossPnl: 25,
    fees: 5,
    planFollowed: true,
    ...overrides,
  };
}

describe("per-trade calculations", () => {
  it("calculates R, planned and actual risk ratios, duration, and net P&L", () => {
    expect(calculateTradeMetrics(makeTrade())).toEqual({
      rMultiple: 2,
      plannedRR: 1,
      actualRR: 0.4,
      durationMs: 8_040_000,
      durationLabel: "2h 14m",
      netPnl: 20,
    });
  });

  it("signs actual R:R from the direction of the outcome", () => {
    expect(calculateTradeMetrics(makeTrade({ direction: "Short", stopLoss: 102, actualExit: 98 })).actualRR).toBe(1);
    expect(calculateTradeMetrics(makeTrade({ direction: "Long", actualExit: 98 })).actualRR).toBe(-0.4);
  });

  it("handles zero risk, missing prices, and open trades", () => {
    const metrics = calculateTradeMetrics(makeTrade({ initialRisk: 0, plannedEntry: 95, stopLoss: 95, actualExit: null, exitAt: null }));
    expect(metrics.rMultiple).toBeNull();
    expect(metrics.plannedRR).toBeNull();
    expect(metrics.actualRR).toBeNull();
    expect(metrics.durationMs).toBeNull();
    expect(metrics.durationLabel).toBe("Open");
    expect(calculateTradeMetrics(makeTrade({ grossPnl: null, netPnl: null })).netPnl).toBeNull();
  });

  it("formats durations including sub-hour and multi-day trades", () => {
    expect(formatTradeDuration(59_000)).toBe("0m");
    expect(formatTradeDuration(90 * 60_000)).toBe("1h 30m");
    expect(formatTradeDuration(26 * 60 * 60_000 + 14 * 60_000)).toBe("1d 2h 14m");
    expect(formatTradeDuration(-1)).toBe("Open");
  });

  it("calculates net P&L and rejects non-finite numbers", () => {
    expect(calculateNetPnl(120, 4)).toBe(116);
    expect(calculateNetPnl(null, 4)).toBeNull();
    expect(calculateNetPnl(Number.NaN, 4)).toBeNull();
  });
});

describe("aggregate calculations", () => {
  const todayStart = new Date("2026-06-09T00:00:00.000Z");
  const tomorrowStart = new Date("2026-06-10T00:00:00.000Z");
  const monthStart = new Date("2026-06-01T00:00:00.000Z");
  const nextMonthStart = new Date("2026-07-01T00:00:00.000Z");

  it("builds equity, drawdown, win rate, profit factor, expectancy, and risk progress", () => {
    const trades: AggregateTradeInput[] = [
      makeTrade({ id: "win", exitAt: new Date("2026-06-09T09:00:00.000Z"), grossPnl: 100, fees: 0, initialRisk: 50 }),
      makeTrade({ id: "loss", exitAt: new Date("2026-06-09T10:00:00.000Z"), grossPnl: -50, fees: 0, initialRisk: 50, planFollowed: false }),
      makeTrade({ id: "flat", exitAt: new Date("2026-06-09T11:00:00.000Z"), grossPnl: 0, fees: 0, initialRisk: 50 }),
    ];
    const metrics = calculateAggregateMetrics(trades, 1000, {
      todayStart,
      tomorrowStart,
      monthStart,
      nextMonthStart,
      dailyDrawdownLimit: 100,
      monthlyProfitTarget: 200,
    });

    expect(metrics.closedTradeCount).toBe(3);
    expect(metrics.currentBalance).toBe(1050);
    expect(metrics.currentDrawdown).toBe(50);
    expect(metrics.maxDrawdown).toBe(50);
    expect(metrics.maxDrawdownPercent).toBeCloseTo(4.54545);
    expect(metrics.equityCurve.map((point) => point.equity)).toEqual([1100, 1050, 1050]);
    expect(metrics.winRate).toBeCloseTo(100 / 3);
    expect(metrics.profitFactor).toBe(2);
    expect(metrics.expectancy).toBeCloseTo(50 / 3);
    expect(metrics.expectancyR).toBeCloseTo(1 / 3);
    expect(metrics.averageWin).toBe(100);
    expect(metrics.averageLoss).toBe(50);
    expect(metrics.planCompliance).toBeCloseTo(200 / 3);
    expect(metrics.todayPnl).toBe(50);
    expect(metrics.monthlyPnl).toBe(50);
    expect(metrics.dailyDrawdownUsed).toBe(0);
    expect(metrics.dailyDrawdownProgress).toBe(0);
    expect(metrics.monthlyTargetProgress).toBe(25);
  });

  it("returns safe empty metrics and infinite profit factor when there are no losses", () => {
    const empty = calculateAggregateMetrics([], 5000, { todayStart, tomorrowStart, monthStart, nextMonthStart });
    expect(empty.currentBalance).toBe(5000);
    expect(empty.equityCurve).toEqual([]);
    expect(empty.winRate).toBe(0);
    expect(empty.profitFactor).toBe(0);
    expect(empty.expectancy).toBe(0);
    expect(empty.expectancyR).toBeNull();

    const winner = makeTrade({ grossPnl: 20, fees: 0 });
    expect(calculateAggregateMetrics([winner], 5000, { todayStart, tomorrowStart, monthStart, nextMonthStart }).profitFactor).toBe(Number.POSITIVE_INFINITY);
  });

  it("ignores open trades for realized metrics and counts them for plan compliance", () => {
    const openTrade = makeTrade({ exitAt: null, actualExit: null, grossPnl: null, netPnl: null, planFollowed: true });
    const metrics = calculateAggregateMetrics([openTrade], 750, { todayStart, tomorrowStart, monthStart, nextMonthStart });
    expect(metrics.closedTradeCount).toBe(0);
    expect(metrics.currentBalance).toBe(750);
    expect(metrics.planCompliance).toBe(100);
  });
});
