import Link from "next/link";
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, X } from "lucide-react";
import { calendarMonth, calendarMonthDays, formatMonth, getAnalyticsPageData } from "@/lib/analytics/data";
import { searchParamsToQuery, type TradeSearchParams } from "@/lib/trades/query";

function money(value: number, currency: string | null) {
  if (!currency) return "Mixed";
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
}

function monthHref(params: TradeSearchParams, year: number, month: number) {
  const query = searchParamsToQuery(params);
  const monthDate = new Date(Date.UTC(year, month - 1, 1));
  const targetYear = monthDate.getUTCFullYear();
  const targetMonth = monthDate.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  query.set("month", String(targetYear) + "-" + String(targetMonth).padStart(2, "0"));
  query.set("range", "custom");
  query.set("from", String(targetYear) + "-" + String(targetMonth).padStart(2, "0") + "-01");
  query.set("to", String(targetYear) + "-" + String(targetMonth).padStart(2, "0") + "-" + String(lastDay).padStart(2, "0"));
  query.delete("day");
  return "/app/calendar?" + query.toString();
}

function dayHref(params: TradeSearchParams, key: string | null) {
  const query = searchParamsToQuery(params);
  if (key) query.set("day", key);
  else query.delete("day");
  return "/app/calendar?" + query.toString();
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<TradeSearchParams> }) {
  const params = await searchParams;
  const data = await getAnalyticsPageData(params);
  const { year, month } = calendarMonth(params, data.timezone);
  const monthKey = String(year) + "-" + String(month).padStart(2, "0");
  const days = calendarMonthDays(year, month);
  const rowsByDay = new Map(data.calendar.dailyRows.map((row) => [row.date, row]));
  const selectedRaw = Array.isArray(params.day) ? params.day[0] : params.day;
  const selectedDay = typeof selectedRaw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(selectedRaw) && selectedRaw.startsWith(monthKey) ? selectedRaw : null;
  const selectedTrades = selectedDay ? data.calendar.trades.filter((trade) => trade.date === selectedDay) : [];
  const weeks = Array.from({ length: days.length / 7 }, (_, index) => days.slice(index * 7, index * 7 + 7));
  const summaryRows = days.filter((day) => day.inMonth).map((day) => ({ ...day, pnl: rowsByDay.get(day.key)?.pnl ?? 0, trades: rowsByDay.get(day.key)?.trades ?? 0 }));
  const monthPnl = summaryRows.reduce((sum, day) => sum + day.pnl, 0);
  const monthTradeCount = summaryRows.reduce((sum, day) => sum + day.trades, 0);
  const query = searchParamsToQuery(params).toString();
  const previousDate = new Date(Date.UTC(year, month - 2, 1));
  const nextDate = new Date(Date.UTC(year, month, 1));

  return <div className="app-page calendar-page">
    <div className="app-page-heading"><div><p className="eyebrow">YOUR JOURNAL / {data.selectedAccountName.toUpperCase()}</p><h1>Trading calendar</h1><p>Review realized outcomes by day and open the trades from any date.</p></div></div>
    {data.mixedCurrencies ? <p className="analytics-currency-note">Multiple account currencies are selected. Daily P&amp;L totals are hidden; trade counts remain available.</p> : null}
    <section className="journal-panel full-calendar-panel">
      <div className="calendar-page-heading">
        <div><p className="eyebrow">MONTHLY REVIEW</p><h2>{formatMonth(year, month)}</h2><p>{monthTradeCount} closed trades {data.mixedCurrencies ? "" : " · " + money(monthPnl, data.currency) + " net"}</p></div>
        <div className="calendar-month-controls">
          <Link className="calendar-nav-button" href={monthHref(params, previousDate.getUTCFullYear(), previousDate.getUTCMonth() + 1)} aria-label="Previous month"><ArrowLeft size={15} /></Link>
          <Link className="calendar-nav-button" href={monthHref(params, nextDate.getUTCFullYear(), nextDate.getUTCMonth() + 1)} aria-label="Next month"><ArrowRight size={15} /></Link>
        </div>
      </div>

      <div className={"full-calendar-layout" + (selectedDay ? " has-selected-day" : "")}>
        <div className="calendar-main">
          <div className="calendar-full-grid calendar-full-weekdays">{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => <span key={day}>{day}</span>)}<span>Week</span></div>
          <div className="calendar-weeks">{weeks.map((week, weekIndex) => {
            const totals = week.filter((day) => day.inMonth).reduce((sum, day) => sum + (rowsByDay.get(day.key)?.pnl ?? 0), 0);
            const count = week.filter((day) => day.inMonth).reduce((sum, day) => sum + (rowsByDay.get(day.key)?.trades ?? 0), 0);
            return <div className="calendar-full-grid calendar-week-row" key={weekIndex}>
              {week.map((day) => {
                const row = rowsByDay.get(day.key);
                const active = selectedDay === day.key;
                const tone = data.mixedCurrencies ? "" : row?.pnl && row.pnl > 0 ? " profit" : row?.pnl && row.pnl < 0 ? " loss" : " flat";
                return day.inMonth ? <Link key={day.key} href={dayHref(params, day.key)} aria-current={active ? "date" : undefined} className={"calendar-full-day" + tone + (active ? " selected" : "")}>
                  <span>{day.day}</span>
                  {row?.trades ? <><b>{data.mixedCurrencies ? row.trades + " trades" : money(row.pnl ?? 0, data.currency)}</b><small>{row.trades} trade{row.trades === 1 ? "" : "s"}</small></> : <small className="no-calendar-trades">No trades</small>}
                </Link> : <span key={day.key} className="calendar-full-day outside-month" aria-hidden="true" />
              })}
              <div className="calendar-week-total"><span>Week {weekIndex + 1}</span><b>{data.mixedCurrencies ? count + " trades" : money(totals, data.currency)}</b><small>{count} closed</small></div>
            </div>;
          })}</div>
          <p className="journal-panel-footnote"><span className="calendar-legend-dot positive" /> Profitable day <span className="calendar-legend-dot negative" /> Losing day <span className="calendar-legend-dot neutral" /> No closed P&amp;L</p>
        </div>

        {selectedDay ? <aside className="calendar-day-detail">
          <div className="calendar-detail-heading"><div><p className="eyebrow">DAY REVIEW</p><h3>{new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(selectedDay + "T12:00:00Z"))}</h3></div><Link href={dayHref(params, null)} aria-label="Close day detail"><X size={16} /></Link></div>
          {selectedTrades.length ? <><div className="calendar-day-summary"><span>{selectedTrades.length} closed trade{selectedTrades.length === 1 ? "" : "s"}</span>{!data.mixedCurrencies ? <b>{money(selectedTrades.reduce((sum, trade) => sum + (trade.netPnl ?? 0), 0), data.currency)}</b> : null}</div><div className="calendar-day-trades">{selectedTrades.map((trade) => <Link key={trade.id} href={"/app/trades/" + encodeURIComponent(trade.id) + (query ? "?" + query : "")}>
            <span className={"direction-mark " + (trade.direction === "Long" ? "long" : "short")}>{trade.direction === "Long" ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}</span>
            <span><b>{trade.symbol}</b><small>{trade.session} · {trade.rMultiple === null ? "R not recorded" : trade.rMultiple.toFixed(2) + "R"}</small></span>
            {!data.mixedCurrencies ? <strong className={(trade.netPnl ?? 0) > 0 ? "is-profit" : (trade.netPnl ?? 0) < 0 ? "is-loss" : ""}>{money(trade.netPnl ?? 0, data.currency)}</strong> : null}
          </Link>)}</div></> : <div className="journal-empty-state compact"><CalendarDays size={18} /><p>No closed trades on this date in the selected range.</p></div>}
        </aside> : null}
      </div>
    </section>
  </div>;
}
