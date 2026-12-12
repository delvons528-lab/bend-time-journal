import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Pencil, ShieldCheck } from "lucide-react";
import { calculateTradeMetrics } from "@/lib/calculations";
import { TradeDeleteButton, ScreenshotViewer } from "@/components/trades/trade-case-controls";
import { getTradeCaseData } from "@/lib/trades/data";
import { searchParamsToQuery, type TradeSearchParams } from "@/lib/trades/query";

function money(value: number | null, currency: string) {
  if (value == null) return "Open";
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

function dateTime(value: Date | null, timezone: string) {
  if (!value) return "Open";
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(value);
  } catch {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(value);
  }
}

function price(value: number | null) {
  return value == null ? "Not recorded" : new Intl.NumberFormat(undefined, { maximumFractionDigits: 5 }).format(value);
}

function Detail({ label, value, mono = false }: { label: string; value: string | number | null; mono?: boolean }) {
  return <div className="case-detail-item"><span>{label}</span><b className={mono ? "mono" : ""}>{value == null || value === "" ? "—" : value}</b></div>;
}

export default async function TradeCasePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<TradeSearchParams>;
}) {
  const [{ id }, queryParams] = await Promise.all([params, searchParams]);
  const queryString = searchParamsToQuery(queryParams).toString();
  const { trade, previousId, nextId, timezone } = await getTradeCaseData(id, queryParams);
  const metrics = calculateTradeMetrics(trade);
  const directionClass = trade.direction === "Short" ? "short" : "long";
  const pnlClass = metrics.netPnl == null ? "" : metrics.netPnl > 0 ? "is-profit" : metrics.netPnl < 0 ? "is-loss" : "is-flat";
  const rClass = metrics.rMultiple == null ? "" : metrics.rMultiple > 0 ? "is-profit" : metrics.rMultiple < 0 ? "is-loss" : "is-flat";
  const previousHref = previousId ? `/app/trades/${previousId}${queryString ? `?${queryString}` : ""}` : null;
  const nextHref = nextId ? `/app/trades/${nextId}${queryString ? `?${queryString}` : ""}` : null;

  return <div className="app-page trade-case-page">
    <div className="trade-case-top-actions"><Link className="trade-back-link" href={`/app/trades${queryString ? `?${queryString}` : ""}`}><ArrowLeft size={14} /> Trade log</Link><div><Link className="button button-secondary" href={`/app/trades/${trade.id}/edit${queryString ? `?${queryString}` : ""}`}><Pencil size={14} /> Edit trade</Link><TradeDeleteButton tradeId={trade.id} queryString={queryString} /></div></div>
    <header className="trade-case-header">
      <div className="trade-case-title"><span className="eyebrow">TRADE CASE STUDY</span><div><h1>{trade.symbol}</h1><span className={`direction-badge ${directionClass}`}>{trade.direction}</span><span className="trade-case-session">{trade.session} session</span></div><p>{dateTime(trade.entryAt, timezone)}{trade.setup ? <> <span>·</span> {trade.setup.name}</> : null}</p></div>
      <div className="trade-case-result"><span>NET P&amp;L</span><b className={pnlClass}>{money(metrics.netPnl, trade.account.currency)}</b><div className="trade-case-r"><span>R-MULTIPLE</span><b className={rClass}>{metrics.rMultiple == null ? "—" : `${metrics.rMultiple > 0 ? "+" : ""}${metrics.rMultiple.toFixed(2)}R`}</b></div></div>
    </header>

    <section className="trade-case-panel screenshot-panel">
      <div className="trade-case-panel-heading"><div><p className="eyebrow">MARKET CONTEXT</p><h2>Before and after</h2></div><span><ShieldCheck size={14} /> Private to your account</span></div>
      <ScreenshotViewer beforeUrl={trade.beforeScreenshotUrl} afterUrl={trade.afterScreenshotUrl} />
    </section>

    <section className="trade-case-panel trade-case-timeline-panel">
      <div className="trade-case-panel-heading"><div><p className="eyebrow">TRADE SEQUENCE</p><h2>Plan, entry, and exit</h2></div></div>
      <ol className="trade-case-timeline">
        <li className={trade.plannedEntry === null ? "is-pending" : "is-complete"}>
          <span className="trade-timeline-marker">01</span>
          <div><small>PLANNED</small><b>{trade.plannedEntry === null ? "No planned entry recorded" : `Planned entry ${price(trade.plannedEntry)}`}</b><span>{trade.stopLoss === null ? "No stop level recorded" : `Stop ${price(trade.stopLoss)}`}{trade.takeProfit !== null ? ` · Target ${price(trade.takeProfit)}` : ""}</span></div>
          <time>Before entry</time>
        </li>
        <li className="is-complete">
          <span className="trade-timeline-marker">02</span>
          <div><small>ENTERED</small><b>{trade.direction} {trade.symbol} at {price(trade.actualEntry)}</b><span>{trade.lotSize} lots · {trade.session} session</span></div>
          <time>{dateTime(trade.entryAt, timezone)}</time>
        </li>
        <li className={trade.exitAt ? "is-complete" : "is-current"}>
          <span className="trade-timeline-marker">03</span>
          <div><small>{trade.exitAt ? "EXITED" : "OPEN"}</small><b>{trade.exitAt ? `Closed at ${price(trade.actualExit)}` : "Position remains open"}</b><span>{trade.exitReason ?? (trade.exitAt ? "No exit reason recorded" : "No exit has been recorded")}</span></div>
          <time>{dateTime(trade.exitAt, timezone)}</time>
        </li>
      </ol>
    </section>

    <div className="trade-case-grid">
      <section className="trade-case-panel">
        <div className="trade-case-panel-heading"><div><p className="eyebrow">EXECUTION</p><h2>Trade details</h2></div></div>
        <div className="case-details-grid">
          <Detail label="Account" value={trade.account.name} />
          <Detail label="Symbol" value={trade.symbol} />
          <Detail label="Direction" value={trade.direction} />
          <Detail label="Session" value={trade.session} />
          <Detail label="Entry" value={dateTime(trade.entryAt, timezone)} />
          <Detail label="Exit" value={dateTime(trade.exitAt, timezone)} />
          <Detail label="Lot size" value={trade.lotSize} mono />
          <Detail label="Initial risk" value={money(trade.initialRisk, trade.account.currency)} mono />
          <Detail label="Fees" value={money(trade.fees, trade.account.currency)} mono />
          <Detail label="Exit reason" value={trade.exitReason} />
          <Detail label="Duration" value={metrics.durationLabel} mono />
          <Detail label="Execution rating" value={trade.executionRating == null ? null : `${trade.executionRating}/5`} />
        </div>
      </section>

      <section className="trade-case-panel">
        <div className="trade-case-panel-heading"><div><p className="eyebrow">PLANNED VS ACTUAL</p><h2>Price levels</h2></div></div>
        <div className="case-details-grid">
          <Detail label="Planned entry" value={trade.plannedEntry} mono />
          <Detail label="Actual entry" value={trade.actualEntry} mono />
          <Detail label="Stop loss" value={trade.stopLoss} mono />
          <Detail label="Take profit" value={trade.takeProfit} mono />
          <Detail label="Actual exit" value={trade.actualExit} mono />
          <Detail label="Gross P&L" value={money(trade.grossPnl, trade.account.currency)} mono />
          <Detail label="Net P&L" value={money(metrics.netPnl, trade.account.currency)} mono />
          <Detail label="Planned R:R" value={metrics.plannedRR == null ? null : `${metrics.plannedRR.toFixed(2)}:1`} mono />
          <Detail label="Actual R:R" value={metrics.actualRR == null ? null : `${metrics.actualRR > 0 ? "+" : ""}${metrics.actualRR.toFixed(2)}:1`} mono />
          <Detail label="Market condition" value={trade.marketCondition} />
        </div>
      </section>

      <section className="trade-case-panel">
        <div className="trade-case-panel-heading"><div><p className="eyebrow">PSYCHOLOGY</p><h2>How you showed up</h2></div></div>
        <div className="case-psychology-grid"><div><span>Before</span><b>{trade.preEmotion ?? "Not recorded"}</b></div><div><span>After</span><b>{trade.postEmotion ?? "Not recorded"}</b></div><div><span>Plan followed</span><b>{trade.planFollowed === null ? "Not recorded" : trade.planFollowed ? "Yes" : "No"}</b></div></div>
        <div className="case-mistake-tags"><span>Mistake tags</span>{trade.mistakeTags.length ? <div>{trade.mistakeTags.map((item) => <span key={item.tagId}>{item.tag.name}</span>)}</div> : <b>None recorded</b>}</div>
      </section>

      <section className="trade-case-panel trade-case-notes-panel">
        <div className="trade-case-panel-heading"><div><p className="eyebrow">TRADE REVIEW</p><h2>Thesis and notes</h2></div></div>
        <div className="case-note-block"><span>Pre-trade thesis</span><p>{trade.preTradeThesis || "No pre-trade thesis was recorded."}</p></div>
        <div className="case-note-block"><span>Post-trade notes</span><p>{trade.postTradeNotes || "No post-trade notes were recorded."}</p></div>
      </section>
    </div>

    <nav className="trade-case-neighbors" aria-label="Trade navigation">
      {previousHref ? <Link href={previousHref}><ArrowLeft size={14} /><span><small>PREVIOUS TRADE</small><b>Previous</b></span></Link> : <span className="neighbor-disabled"><ArrowLeft size={14} /><span><small>PREVIOUS TRADE</small><b>First in this view</b></span></span>}
      <Link className="trade-case-all-link" href={`/app/trades${queryString ? `?${queryString}` : ""}`}>All trades <ArrowUpRight size={14} /></Link>
      {nextHref ? <Link className="neighbor-next" href={nextHref}><span><small>NEXT TRADE</small><b>Next</b></span><ArrowRight size={14} /></Link> : <span className="neighbor-disabled neighbor-next"><span><small>NEXT TRADE</small><b>Last in this view</b></span><ArrowRight size={14} /></span>}
    </nav>
  </div>;
}
