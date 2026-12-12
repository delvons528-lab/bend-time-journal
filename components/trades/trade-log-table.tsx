"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { ChevronDown, Columns3 } from "lucide-react";
import { bulkTradeAction } from "@/app/app/trades/actions";
import { calculateTradeMetrics } from "@/lib/calculations";
import { SegmentedControl } from "@/components/ui/segmented-control";

type TradeRow = {
  id: string;
  entryAt: Date;
  direction: string;
  symbol: string;
  session: string;
  plannedEntry: number | null;
  actualEntry: number;
  stopLoss: number | null;
  takeProfit: number | null;
  actualExit: number | null;
  exitAt: Date | null;
  initialRisk: number;
  fees: number;
  grossPnl: number | null;
  netPnl: number | null;
  exitReason: string | null;
  planFollowed: boolean | null;
  executionRating: number | null;
  setup: { id: string; name: string } | null;
  account: { id: string; name: string; currency: string };
  mistakeTags: { tag: { id: string; name: string } }[];
};

type TradeColumn = { label: string; sort: string; href: string; active: boolean; order: string };
type Density = "comfortable" | "compact";

function formatMoney(value: number | null, currency: string) {
  if (value == null) return "—";
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "2-digit" }).format(new Date(date));
}

function ratingLabel(rating: number | null) {
  return rating == null ? "Not rated" : `${rating} out of 5 stars`;
}

function cellContent(sort: string, trade: TradeRow, metrics: ReturnType<typeof calculateTradeMetrics>, href: string): ReactNode {
  const pnlClass = trade.netPnl == null ? "" : trade.netPnl > 0 ? "is-profit" : trade.netPnl < 0 ? "is-loss" : "is-flat";
  const rClass = metrics.rMultiple == null ? "" : metrics.rMultiple > 0 ? "is-profit" : metrics.rMultiple < 0 ? "is-loss" : "is-flat";
  switch (sort) {
    case "entryAt": return <Link className="trade-cell-link mono" href={href}>{formatDate(trade.entryAt)}</Link>;
    case "symbol": return <Link className="trade-cell-link" href={href}><b>{trade.symbol}</b>{trade.mistakeTags.length ? <small className="trade-row-tag">{trade.mistakeTags.map((item) => item.tag.name).join(" · ")}</small> : null}</Link>;
    case "direction": return <Link className="trade-cell-link" href={href}><span className={`direction-badge ${trade.direction.toLowerCase()}`}>{trade.direction}</span></Link>;
    case "session": return <Link className="trade-cell-link" href={href}><span className="trade-session-badge">{trade.session}</span></Link>;
    case "setup": return <Link className="trade-cell-link" href={href}>{trade.setup?.name ?? <span className="muted-dash">—</span>}</Link>;
    case "netPnl": return <Link className={`trade-cell-link mono ${pnlClass}`} href={href}>{formatMoney(trade.netPnl, trade.account.currency)}</Link>;
    case "rMultiple": return <Link className={`trade-cell-link mono ${rClass}`} href={href}>{metrics.rMultiple == null ? "—" : `${metrics.rMultiple > 0 ? "+" : ""}${metrics.rMultiple.toFixed(2)}R`}</Link>;
    case "exitReason": return <Link className="trade-cell-link" href={href}>{trade.exitReason ? <span className="trade-exit-badge">{trade.exitReason}</span> : <span className="muted-dash">—</span>}</Link>;
    case "planFollowed": return <Link className="trade-cell-link" href={href}><span className={trade.planFollowed === true ? "plan-result followed" : trade.planFollowed === false ? "plan-result not-followed" : "plan-result plan-unknown"}>{trade.planFollowed === true ? "Yes" : trade.planFollowed === false ? "No" : "—"}</span></Link>;
    case "executionRating": return <Link className="trade-cell-link rating-cell mono" href={href} aria-label={ratingLabel(trade.executionRating)}>{trade.executionRating == null ? "—" : <><span aria-hidden="true">{"★".repeat(trade.executionRating)}<i>{"★".repeat(5 - trade.executionRating)}</i></span><small>{trade.executionRating}/5</small></>}</Link>;
    default: return <Link className="trade-cell-link" href={href}>—</Link>;
  }
}

export function TradeLogTable({ rows, setups, queryString, columns }: {
  rows: TradeRow[];
  setups: { id: string; name: string }[];
  queryString: string;
  columns: TradeColumn[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [setupId, setSetupId] = useState("");
  const [pending, startTransition] = useTransition();
  const [density, setDensity] = useState<Density>("comfortable");
  const [visibleSorts, setVisibleSorts] = useState(() => columns.map((column) => column.sort));
  const visibleColumns = columns.filter((column) => visibleSorts.includes(column.sort));
  const allSelected = rows.length > 0 && rows.every((row) => selected.includes(row.id));

  function selectAll(checked: boolean) {
    setSelected((current) => {
      const visible = new Set(rows.map((row) => row.id));
      const remaining = current.filter((id) => !visible.has(id));
      return checked ? [...remaining, ...rows.map((row) => row.id)] : remaining;
    });
  }

  function toggleColumn(sort: string, checked: boolean) {
    setVisibleSorts((current) => {
      if (checked) return current.includes(sort) ? current : [...current, sort];
      if (current.length <= 1) return current;
      return current.filter((key) => key !== sort);
    });
  }

  function runBulkAction(action: "delete" | "set-setup") {
    if (!selected.length) return;
    if (action === "delete" && !window.confirm(`Delete ${selected.length} selected trade${selected.length === 1 ? "" : "s"}? This cannot be undone.`)) return;
    startTransition(async () => {
      const result = await bulkTradeAction({ ids: selected, action, setupId: action === "set-setup" ? setupId || null : null });
      if (!result.ok) {
        toast.error(result.message ?? "The selected trades could not be updated.");
        return;
      }
      toast.success(result.message ?? "Trades updated.");
      setSelected([]);
      router.refresh();
    });
  }

  return <>
    <div className="trade-table-display-controls">
      <span className="trade-table-display-label">Table display</span>
      <div className="trade-table-display-actions">
        <SegmentedControl
          label="Row density"
          className="trade-density-control"
          value={density}
          onChange={setDensity}
          options={[{ value: "comfortable", label: "Comfortable" }, { value: "compact", label: "Compact" }]}
        />
        <details className="trade-column-menu">
          <summary><Columns3 size={14} /> Columns <span>{visibleColumns.length}/{columns.length}</span><ChevronDown size={12} /></summary>
          <div className="trade-column-menu-popover">
            <b>Visible columns</b>
            {columns.map((column) => <label key={column.sort}>
              <input type="checkbox" checked={visibleSorts.includes(column.sort)} onChange={(event) => toggleColumn(column.sort, event.target.checked)} disabled={visibleSorts.includes(column.sort) && visibleSorts.length === 1} />
              <span>{column.label}</span>
            </label>)}
          </div>
        </details>
      </div>
    </div>
    <div className="trade-bulk-bar" aria-live="polite">
      <span>{selected.length ? `${selected.length} selected` : "Select trades for bulk actions"}</span>
      <div>
        <label><span className="sr-only">Change selected trades to setup</span><select value={setupId} onChange={(event) => setSetupId(event.target.value)} disabled={!selected.length || pending}><option value="">No setup</option>{setups.map((setup) => <option key={setup.id} value={setup.id}>{setup.name}</option>)}</select></label>
        <button type="button" onClick={() => runBulkAction("set-setup")} disabled={!selected.length || pending}>Set setup</button>
        <button className="bulk-delete-button" type="button" onClick={() => runBulkAction("delete")} disabled={!selected.length || pending}>Delete</button>
      </div>
    </div>
    <div className="trade-table-scroll">
      <table className={`trade-table density-${density}`} style={{ minWidth: `${Math.max(790, 150 + visibleColumns.length * 93)}px` }}>
        <thead><tr>
          <th className="trade-select-heading"><input type="checkbox" aria-label="Select all trades on this page" checked={allSelected} onChange={(event) => selectAll(event.target.checked)} /></th>
          {visibleColumns.map((column) => <th key={column.sort} aria-sort={column.active ? column.order === "asc" ? "ascending" : "descending" : "none"}><Link href={column.href}>{column.label}{column.active ? <span aria-hidden="true">{column.order === "asc" ? " ↑" : " ↓"}</span> : null}</Link></th>)}
        </tr></thead>
        <tbody>
          {rows.map((trade) => {
            const metrics = calculateTradeMetrics(trade);
            const href = `/app/trades/${trade.id}${queryString ? `?${queryString}` : ""}`;
            return <tr className="trade-data-row" key={trade.id}>
              <td><input type="checkbox" aria-label={`Select ${trade.symbol} trade on ${formatDate(trade.entryAt)}`} checked={selected.includes(trade.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, trade.id] : current.filter((id) => id !== trade.id))} /></td>
              {visibleColumns.map((column) => <td key={column.sort}>{cellContent(column.sort, trade, metrics, href)}</td>)}
            </tr>;
          })}
        </tbody>
      </table>
    </div>
  </>;
}
