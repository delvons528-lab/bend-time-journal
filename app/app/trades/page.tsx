import Link from "next/link";
import { Download, Plus, X } from "lucide-react";
import { TradeLogTable } from "@/components/trades/trade-log-table";
import { getTradeListPageData } from "@/lib/trades/data";
import { searchParamsToQuery, type TradeSearchParams } from "@/lib/trades/query";
import { DIRECTIONS, SESSIONS } from "@/types";

type TradesPageProps = { searchParams: Promise<TradeSearchParams> };

function sortHref(params: TradeSearchParams, sort: string) {
  const query = searchParamsToQuery(params);
  const sameSort = query.get("sort") === sort;
  const activeOrder = query.get("order") ?? "desc";
  query.set("sort", sort);
  query.set("order", sameSort && activeOrder === "asc" ? "desc" : "asc");
  query.delete("page");
  return `/app/trades?${query.toString()}`;
}

function HiddenGlobalParams({ params }: { params: TradeSearchParams }) {
  return <>
    {(["account", "range", "from", "to"] as const).map((key) => {
      const value = params[key];
      return typeof value === "string" && value ? <input key={key} type="hidden" name={key} value={value} /> : null;
    })}
  </>;
}

export default async function TradesPage({ searchParams }: TradesPageProps) {
  const params = await searchParams;
  const data = await getTradeListPageData(params);
  const query = searchParamsToQuery(params);
  const exportHref = `/api/trades/export?${query.toString()}`;
  const activeFilters = [
    data.filters.q ? { key: "q", label: `Search: ${data.filters.q}` } : null,
    data.filters.direction ? { key: "direction", label: data.filters.direction } : null,
    data.filters.session ? { key: "session", label: data.filters.session } : null,
    data.filters.setupId ? { key: "setupId", label: `Setup: ${data.setups.find((setup) => setup.id === data.filters.setupId)?.name ?? "Selected"}` } : null,
    data.filters.exitReason ? { key: "exitReason", label: `Exit: ${data.filters.exitReason}` } : null,
    data.filters.mistakeTagId ? { key: "mistakeTagId", label: `Mistake: ${data.mistakeTags.find((tag) => tag.id === data.filters.mistakeTagId)?.name ?? "Selected"}` } : null,
    data.filters.outcome ? { key: "outcome", label: `Outcome: ${data.filters.outcome}` } : null,
    data.filters.planFollowed ? { key: "planFollowed", label: data.filters.planFollowed === "yes" ? "Plan followed" : "Plan not followed" } : null,
  ].filter((item): item is { key: string; label: string } => item !== null);
  const removeFilterHref = (key: string) => {
    const next = new URLSearchParams(query);
    next.delete(key);
    next.delete("page");
    return `/app/trades?${next.toString()}`;
  };
  const clearFilterHref = () => {
    const next = new URLSearchParams(query);
    for (const key of ["q", "direction", "session", "setupId", "exitReason", "mistakeTagId", "outcome", "planFollowed", "page"]) next.delete(key);
    return `/app/trades?${next.toString()}`;
  };
  const columns = [
    ["Date", "entryAt"], ["Symbol", "symbol"], ["Direction", "direction"], ["Session", "session"],
    ["Setup", "setup"], ["Net P&L", "netPnl"], ["R-Multiple", "rMultiple"], ["Exit reason", "exitReason"],
    ["Plan", "planFollowed"], ["Rating", "executionRating"],
  ].map(([label, sort]) => ({ label, sort, href: sortHref(params, sort), active: data.filters.sort === sort, order: data.filters.order }));
  const pageHref = (page: number) => {
    const next = new URLSearchParams(query);
    if (page <= 1) next.delete("page");
    else next.set("page", String(page));
    return `/app/trades?${next.toString()}`;
  };

  return <div className="app-page trade-log-page">
    <div className="app-page-heading trade-page-heading">
      <div><p className="eyebrow">YOUR JOURNAL</p><h1>Trades</h1><p>Search and review each decision with its plan and outcome.</p></div>
      <div className="trade-heading-actions"><Link className="button button-secondary" href={exportHref}><Download size={14} /> Export CSV</Link><Link className="button button-primary app-page-cta" href={`/app/trades/new?${query.toString()}`}><Plus size={15} /> Log a trade</Link></div>
    </div>

    <form className="trade-filter-form" method="get">
      <HiddenGlobalParams params={params} />
      <label className="trade-search-field"><span className="sr-only">Search symbol or notes</span><input type="search" name="q" defaultValue={data.filters.q} placeholder="Search symbol or notes" /><span aria-hidden="true">⌕</span></label>
      <label><span className="sr-only">Direction</span><select name="direction" defaultValue={data.filters.direction ?? ""}><option value="">All directions</option>{DIRECTIONS.map((direction) => <option key={direction}>{direction}</option>)}</select></label>
      <label><span className="sr-only">Session</span><input type="search" name="session" list="trade-session-filters" defaultValue={data.filters.session ?? ""} placeholder="All sessions" /><datalist id="trade-session-filters">{SESSIONS.map((session) => <option key={session} value={session} />)}</datalist></label>
      <label><span className="sr-only">Setup</span><select name="setupId" defaultValue={data.filters.setupId ?? ""}><option value="">All setups</option>{data.setups.map((setup) => <option key={setup.id} value={setup.id}>{setup.name}</option>)}</select></label>
      <label><span className="sr-only">Exit reason</span><select name="exitReason" defaultValue={data.filters.exitReason ?? ""}><option value="">All exit reasons</option>{data.exitReasons.map((reason) => <option key={reason}>{reason}</option>)}</select></label>
      <label><span className="sr-only">Mistake tag</span><select name="mistakeTagId" defaultValue={data.filters.mistakeTagId ?? ""}><option value="">All mistakes</option>{data.mistakeTags.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}</select></label>
      <label><span className="sr-only">Outcome</span><select name="outcome" defaultValue={data.filters.outcome ?? ""}><option value="">All outcomes</option><option value="win">Win</option><option value="loss">Loss</option><option value="breakeven">Breakeven</option><option value="open">Open</option></select></label>
      <label><span className="sr-only">Plan followed</span><select name="planFollowed" defaultValue={data.filters.planFollowed ?? ""}><option value="">Any plan result</option><option value="yes">Plan followed</option><option value="no">Plan not followed</option></select></label>
      <button className="button button-secondary trade-filter-submit" type="submit">Apply filters</button>
      <Link className="trade-clear-filters" href={`/app/trades?${["account", "range", "from", "to"].map((key) => query.has(key) ? `${key}=${encodeURIComponent(query.get(key) ?? "")}` : "").filter(Boolean).join("&")}`}>Clear</Link>
    </form>

    {activeFilters.length ? <div className="trade-active-filters" aria-label="Active filters">
      <span>Filtered by</span>
      {activeFilters.map((filter) => <Link href={removeFilterHref(filter.key)} className="trade-filter-chip" key={filter.key}>{filter.label}<X size={12} aria-hidden="true" /><span className="sr-only">Remove filter</span></Link>)}
      <Link className="trade-clear-active-filters" href={clearFilterHref()}>Clear all</Link>
    </div> : null}

    <div className="trade-log-summary"><span><b>{data.total.toLocaleString()}</b> {data.total === 1 ? "trade" : "trades"}</span><span>Showing {data.total ? (data.filters.page - 1) * 25 + 1 : 0}–{Math.min(data.filters.page * 25, data.total)} of {data.total}</span></div>
    <div className="trade-table-section">
      <TradeLogTable rows={data.trades} setups={data.setups} queryString={query.toString()} columns={columns} />
      {!data.trades.length ? <div className="trade-empty-state"><span className="trade-empty-mark">BT</span><h2>{data.total ? "No trades match these filters." : "No trades in this view yet."}</h2><p>Adjust the filters or record your first trade to start building a review history.</p><Link className="button button-primary" href={`/app/trades/new?${query.toString()}`}><Plus size={14} /> Log a trade</Link></div> : null}
    </div>
    {data.pageCount > 1 ? <nav className="trade-pagination" aria-label="Trade log pages"><span>Page {data.filters.page} of {data.pageCount}</span><div><Link aria-disabled={data.filters.page <= 1} className={data.filters.page <= 1 ? "disabled" : ""} href={pageHref(Math.max(1, data.filters.page - 1))}>Previous</Link><Link aria-disabled={data.filters.page >= data.pageCount} className={data.filters.page >= data.pageCount ? "disabled" : ""} href={pageHref(Math.min(data.pageCount, data.filters.page + 1))}>Next</Link></div></nav> : null}
  </div>;
}
