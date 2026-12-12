"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArrowUpRight, Plus, RotateCcw, Save, Trash2, WalletCards, X } from "lucide-react";
import { toast } from "sonner";
import { ACCOUNT_TYPES } from "@/types";
import { deleteEmptyAccountAction, saveAccountAction, setAccountArchivedAction } from "@/app/app/accounts/actions";

type AccountItem = {
  id: string; name: string; type: string; broker: string | null; currency: string; startingBalance: number;
  dailyDrawdownLimit: number; maxDrawdownLimit: number; monthlyProfitTarget: number; isArchived: boolean;
  stats: { currentBalance: number; dailyUsed: number; dailyProgress: number | null; maxDrawdown: number; maxDrawdownProgress: number | null; monthlyPnl: number; monthlyTargetProgress: number | null; tradeCount: number };
};
type Draft = Omit<AccountItem, "id" | "isArchived" | "stats">;

const blank: Draft = { name: "", type: "Personal", broker: "", currency: "USD", startingBalance: 10000, dailyDrawdownLimit: 500, maxDrawdownLimit: 1000, monthlyProfitTarget: 1000 };

function money(value: number, currency: string) {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value); }
  catch { return value.toFixed(0) + " " + currency; }
}
function tone(value: number | null) { return value === null ? "" : value >= 90 ? "critical" : value >= 70 ? "warning" : "safe"; }

function AccountForm({ initial, onSave, onClose, pending, error }: { initial: Draft; onSave: (value: Draft) => void; onClose: () => void; pending: boolean; error: string }) {
  const [draft, setDraft] = useState<Draft>(initial);
  function field<K extends keyof Draft>(key: K, value: Draft[K]) { setDraft((current) => ({ ...current, [key]: value })); }
  const numbers = [
    ["startingBalance", "Starting balance"],
    ["dailyDrawdownLimit", "Daily drawdown limit"],
    ["maxDrawdownLimit", "Maximum drawdown limit"],
    ["monthlyProfitTarget", "Monthly profit target"],
  ] as const;
  return <form className="workspace-modal" onSubmit={(event) => { event.preventDefault(); onSave(draft); }}>
    <div className="workspace-modal-heading"><div><p className="eyebrow">TRADING ACCOUNT</p><h2>{initial.name ? "Edit account" : "Create account"}</h2></div><button type="button" aria-label="Close account form" onClick={onClose}><X size={17} /></button></div>
    <div className="account-form-grid">
      <label className="form-field"><span>Name</span><input value={draft.name} maxLength={80} onChange={(event) => field("name", event.target.value)} /></label>
      <label className="form-field"><span>Type</span><select value={draft.type} onChange={(event) => field("type", event.target.value)}>{ACCOUNT_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label>
      <label className="form-field"><span>Broker</span><input value={draft.broker ?? ""} maxLength={80} onChange={(event) => field("broker", event.target.value)} placeholder="Optional" /></label>
      <label className="form-field"><span>Currency</span><select value={draft.currency} onChange={(event) => field("currency", event.target.value)}>{["USD", "EUR", "GBP", "KES", "JPY", "AUD", "CAD", "CHF"].map((currency) => <option key={currency}>{currency}</option>)}</select></label>
      {numbers.map(([key, label]) => <label className="form-field" key={key}><span>{label} ({draft.currency})</span><input type="number" min="0" step="any" value={draft[key]} onChange={(event) => field(key, Number(event.target.value) as Draft[typeof key])} /></label>)}
    </div>
    {error ? <p className="form-alert" role="alert">{error}</p> : null}
    <div className="workspace-modal-actions"><button className="button button-secondary" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={pending} type="submit"><Save size={14} /> {pending ? "Saving…" : "Save account"}</button></div>
  </form>;
}

export function AccountManager({ accounts, queryString, baseCurrency }: { accounts: AccountItem[]; queryString: string; baseCurrency: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<AccountItem | null | false>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AccountItem | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function edit(account?: AccountItem) { setEditing(account ?? null); setEditingId(account?.id ?? null); setError(""); }
  function save(draft: Draft) {
    setError("");
    startTransition(async () => {
      const result = await saveAccountAction(editingId, draft);
      if (!result.ok) { setError(result.message ?? "Account could not be saved."); return; }
      toast.success(result.message);
      setEditing(false);
      router.refresh();
    });
  }
  function archive(account: AccountItem) {
    startTransition(async () => {
      const result = await setAccountArchivedAction(account.id, !account.isArchived);
      if (!result.ok) { toast.error(result.message ?? "Account could not be updated."); return; }
      toast.success(result.message);
      router.refresh();
    });
  }
  function remove() {
    if (!deleting) return;
    setError("");
    startTransition(async () => {
      const result = await deleteEmptyAccountAction({ id: deleting.id, accountName: deleting.name, confirmation });
      if (!result.ok) { setError(result.message ?? "Account could not be deleted."); return; }
      toast.success(result.message);
      setDeleting(null);
      setConfirmation("");
      router.refresh();
    });
  }

  return <>
    <div className="app-page-heading"><div><p className="eyebrow">YOUR JOURNAL / ACCOUNT RULES</p><h1>Accounts</h1><p>Keep each account&apos;s balance, limits, and journal history together.</p></div><button type="button" className="button button-primary app-page-cta" onClick={() => edit()}><Plus size={15} /> New account</button></div>
    {accounts.length ? <div className="account-card-grid">{accounts.map((account) => <article className={"account-summary-card" + (account.isArchived ? " is-archived" : "")} key={account.id}>
      <div className="account-summary-heading"><span className="account-card-icon"><WalletCards size={18} /></span><span className={"setup-status-pill" + (!account.isArchived ? " active" : "")}>{account.isArchived ? "Archived" : "Active"}</span></div>
      <p className="eyebrow">{account.type.toUpperCase()}{account.broker ? " / " + account.broker.toUpperCase() : ""}</p>
      <h2><Link href={"/app/accounts/" + encodeURIComponent(account.id) + (queryString ? "?" + queryString : "")}>{account.name}</Link></h2>
      <div className="account-balance-block"><span>Current balance</span><strong className="mono">{money(account.stats.currentBalance, account.currency)}</strong><small>Starting at {money(account.startingBalance, account.currency)}</small></div>
      <div className="account-rule-list">
        <div><span>Daily limit</span><b className={tone(account.stats.dailyProgress)}>{money(account.stats.dailyUsed, account.currency)} / {money(account.dailyDrawdownLimit, account.currency)}</b></div>
        <div className="account-rule-track"><i className={tone(account.stats.dailyProgress)} style={{ width: Math.max(0, Math.min(100, account.stats.dailyProgress ?? 0)) + "%" }} /></div>
        <div><span>Max drawdown</span><b className={tone(account.stats.maxDrawdownProgress)}>{money(account.stats.maxDrawdown, account.currency)} / {money(account.maxDrawdownLimit, account.currency)}</b></div>
        <div className="account-rule-track"><i className={tone(account.stats.maxDrawdownProgress)} style={{ width: Math.max(0, Math.min(100, account.stats.maxDrawdownProgress ?? 0)) + "%" }} /></div>
        <div><span>Monthly target</span><b className={(account.stats.monthlyPnl >= 0 ? "is-profit" : "is-loss")}>{money(account.stats.monthlyPnl, account.currency)} / {money(account.monthlyProfitTarget, account.currency)}</b></div>
      </div>
      <div className="account-card-actions">
        <Link href={"/app/accounts/" + encodeURIComponent(account.id) + (queryString ? "?" + queryString : "")}>Details <ArrowUpRight size={13} /></Link>
        <button type="button" onClick={() => edit(account)}><Save size={13} /> Edit</button>
        <button type="button" onClick={() => archive(account)} disabled={pending}>{account.isArchived ? <RotateCcw size={13} /> : <Archive size={13} />}{account.isArchived ? "Restore" : "Archive"}</button>
        {!account.stats.tradeCount ? <button type="button" className="danger" onClick={() => { setDeleting(account); setConfirmation(""); setError(""); }}><Trash2 size={13} /> Delete</button> : null}
      </div>
    </article>)}</div> : <section className="journal-empty-state"><WalletCards size={23} /><h2>Add a trading account</h2><p>Your trade log and risk guardrails need an account to attach to.</p><button type="button" className="button button-primary" onClick={() => edit()}><Plus size={14} /> Create account</button></section>}
    {editing !== false ? <div className="modal-backdrop" role="presentation"><AccountForm initial={editing ? { name: editing.name, type: editing.type, broker: editing.broker, currency: editing.currency, startingBalance: editing.startingBalance, dailyDrawdownLimit: editing.dailyDrawdownLimit, maxDrawdownLimit: editing.maxDrawdownLimit, monthlyProfitTarget: editing.monthlyProfitTarget } : { ...blank, currency: baseCurrency }} onSave={save} onClose={() => setEditing(false)} pending={pending} error={error} /></div> : null}
    {deleting ? <div className="modal-backdrop" role="presentation"><section className="workspace-modal confirm-delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-account-title"><div className="workspace-modal-heading"><div><p className="eyebrow">EMPTY ACCOUNT</p><h2 id="delete-account-title">Delete {deleting.name}?</h2></div><button type="button" aria-label="Close" onClick={() => setDeleting(null)}><X size={17} /></button></div><p>Deletion is available only when this account has no trades. Type its name exactly to confirm.</p><label className="form-field"><span>Account name</span><input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>{error ? <p className="form-alert" role="alert">{error}</p> : null}<div className="workspace-modal-actions"><button className="button button-secondary" type="button" onClick={() => setDeleting(null)}>Cancel</button><button className="button button-danger" type="button" disabled={pending || confirmation !== deleting.name} onClick={remove}><Trash2 size={14} /> Delete empty account</button></div></section></div> : null}
  </>;
}
