"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { toast } from "sonner";
import type { z } from "zod";
import { ArrowLeft, ClipboardCheck, ListChecks, Save, Star } from "lucide-react";
import { createTradeAction, updateTradeAction } from "@/app/app/trades/actions";
import { ScreenshotUpload } from "@/components/trades/screenshot-upload";
import { PreTradeChecklist } from "@/components/trades/pre-trade-checklist";
import { calculateTradeMetrics, type TradeCalculationInput } from "@/lib/calculations";
import { tradeFormSchema } from "@/lib/validation/schemas";

export type TradeFormDefaults = {
  accountId: string;
  symbol: string;
  direction: "Long" | "Short";
  session: string;
  entryAt: string;
  exitAt: string;
  plannedEntry: number | null;
  actualEntry: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  actualExit: number | null;
  lotSize: number | null;
  initialRisk: number | null;
  fees: number | null;
  grossPnl: number | null;
  exitReason: string | null;
  setupId: string | null;
  setupName: string;
  marketCondition: string | null;
  preEmotion: string | null;
  postEmotion: string | null;
  planFollowed: boolean | null;
  executionRating: number | null;
  mistakeTagIds: string[];
  preTradeThesis: string;
  postTradeNotes: string;
  beforeScreenshotUrl: string | null;
  afterScreenshotUrl: string | null;
};

type AccountChoice = { id: string; name: string; currency: string; startingBalance?: number; riskBalance?: number; isArchived?: boolean };
type SetupChoice = { id: string; name: string; entryCriteria: { id: string; label: string; position?: number }[] };
type TagChoice = { id: string; name: string };
type TradeFormInput = z.input<typeof tradeFormSchema>;
type TradeFormOutput = z.output<typeof tradeFormSchema>;

function localDateTime(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return format(new Date(date.getTime() - date.getTimezoneOffset() * 60_000), "yyyy-MM-dd'T'HH:mm");
}

function createDefaults(accountId: string, entryAt: string, defaultRisk: number, initial?: TradeFormDefaults, initialSetupId?: string): TradeFormDefaults {
  return initial ? { ...initial, entryAt: localDateTime(initial.entryAt), exitAt: initial.exitAt ? localDateTime(initial.exitAt) : "" } : {
    accountId,
    symbol: "",
    direction: "Long",
    session: "London",
    entryAt: localDateTime(entryAt),
    exitAt: "",
    plannedEntry: null,
    actualEntry: null,
    stopLoss: null,
    takeProfit: null,
    actualExit: null,
    lotSize: null,
    initialRisk: defaultRisk,
    fees: 0,
    grossPnl: null,
    exitReason: null,
    setupId: initialSetupId ?? null,
    setupName: "",
    marketCondition: null,
    preEmotion: null,
    postEmotion: null,
    planFollowed: null,
    executionRating: null,
    mistakeTagIds: [],
    preTradeThesis: "",
    postTradeNotes: "",
    beforeScreenshotUrl: null,
    afterScreenshotUrl: null,
  };
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function dateOrDefault(value: unknown, fallback: Date): Date {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value;
  if (typeof value === "string" && value) {
    const date = new Date(value);
    if (Number.isFinite(date.getTime())) return date;
  }
  return fallback;
}

function formatMoney(value: number | null, currency: string) {
  if (value == null) return "—";
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

export function TradeForm({
  accounts,
  setups,
  mistakeTags,
  emotionTags,
  initialAccountId,
  initialEntryAt,
  initialSetupId,
  initialValues,
  tradeId,
  defaultRisk = 100,
  riskUnit = "USD",
  queryString,
}: {
  accounts: AccountChoice[];
  setups: SetupChoice[];
  mistakeTags: TagChoice[];
  emotionTags: TagChoice[];
  initialAccountId: string;
  initialEntryAt: string;
  initialSetupId?: string;
  initialValues?: TradeFormDefaults;
  tradeId?: string;
  defaultRisk?: number;
  riskUnit?: "USD" | "PERCENT";
  queryString: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState("");
  const [checklistSetupId, setChecklistSetupId] = useState<string | null>(null);
  const [ratingPreview, setRatingPreview] = useState<number | null>(null);
  function defaultRiskForAccount(accountId: string) {
    if (riskUnit !== "PERCENT") return defaultRisk;
    const account = accounts.find((item) => item.id === accountId);
    const balance = account?.riskBalance && account.riskBalance > 0 ? account.riskBalance : account?.startingBalance ?? 0;
    return Math.max(0.01, Math.round(balance * defaultRisk) / 100);
  }
  const defaults = createDefaults(initialAccountId, initialEntryAt, defaultRiskForAccount(initialAccountId), initialValues, initialSetupId);
  const form = useForm<TradeFormInput, unknown, TradeFormOutput>({
    resolver: zodResolver(tradeFormSchema),
    defaultValues: defaults,
    mode: "onSubmit",
  });
  const watched = useWatch({ control: form.control }) as Partial<TradeFormDefaults>;
  const selectedAccount = accounts.find((account) => account.id === (watched.accountId ?? initialAccountId));
  const selectedSetup = setups.find((setup) => setup.id === (watched.setupId ?? ""));
  const selectedMistakes = (watched.mistakeTagIds ?? []) as string[];
  const currency = selectedAccount?.currency ?? "USD";
  const liveMetrics = calculateTradeMetrics({
    direction: watched.direction ?? "Long",
    entryAt: dateOrDefault(watched.entryAt, new Date()),
    exitAt: watched.exitAt ? dateOrDefault(watched.exitAt, new Date()) : null,
    plannedEntry: numberOrNull(watched.plannedEntry),
    actualEntry: numberOrNull(watched.actualEntry) ?? 0,
    stopLoss: numberOrNull(watched.stopLoss),
    takeProfit: numberOrNull(watched.takeProfit),
    actualExit: numberOrNull(watched.actualExit),
    initialRisk: numberOrNull(watched.initialRisk) ?? 0,
    grossPnl: numberOrNull(watched.grossPnl),
    fees: numberOrNull(watched.fees) ?? 0,
  } satisfies TradeCalculationInput);
  const errorMessage = (name: keyof TradeFormOutput) => {
    const error = form.formState.errors[name] as { message?: string } | undefined;
    return error?.message;
  };

  function submitWithMode(mode: "save" | "add-another") {
    setFormError("");
    const submit = form.handleSubmit((values) => {
      startTransition(async () => {
        const result = tradeId ? await updateTradeAction(tradeId, values) : await createTradeAction(values);
        if (!result.ok) {
          setFormError(result.message ?? "Review the highlighted fields and try again.");
          for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
            if (messages[0]) form.setError(field as FieldPath<TradeFormInput>, { type: "server", message: messages[0] });
          }
          return;
        }
        toast.success(result.message ?? "Trade saved.");
        if (mode === "add-another" && !tradeId) {
          form.reset(createDefaults(initialAccountId, new Date().toISOString(), defaultRiskForAccount(initialAccountId)));
          router.refresh();
          return;
        }
        const basePath = tradeId ? result.redirectTo ?? `/app/trades/${tradeId}` : "/app/trades";
        router.replace(queryString ? `${basePath}?${queryString}` : basePath);
        router.refresh();
      });
    });
    void submit();
  }

  function toggleMistake(id: string) {
    const next = selectedMistakes.includes(id) ? selectedMistakes.filter((current) => current !== id) : [...selectedMistakes, id];
    form.setValue("mistakeTagIds", next, { shouldDirty: true, shouldValidate: true });
  }

  function setEmotion(field: "preEmotion" | "postEmotion", emotion: string) {
    const current = form.getValues(field);
    form.setValue(field, current === emotion ? null : emotion, { shouldDirty: true, shouldValidate: true });
  }

  const formErrorFor = (name: keyof TradeFormOutput) => errorMessage(name) ? <small className="field-error">{errorMessage(name)}</small> : null;
  const checklistSetup = setups.find((setup) => setup.id === checklistSetupId);
  const filteredAccounts = accounts.filter((account) => !account.isArchived || account.id === initialValues?.accountId);

  return <>
    <form className="trade-form-layout" onSubmit={(event) => { event.preventDefault(); submitWithMode("save"); }} noValidate>
      <div className="trade-form-main">
        <section className="trade-form-section">
          <div className="trade-form-section-heading"><span className="trade-section-number">01</span><div><h2>Identity</h2><p>Set the instrument, timing, and account for this trade.</p></div></div>
          <div className="trade-form-grid">
            <label className="form-field"><span>Trading account</span><select {...form.register("accountId", { onChange: (event) => {
              if (!initialValues && !form.formState.dirtyFields.initialRisk) form.setValue("initialRisk", defaultRiskForAccount(event.target.value));
            } })}>{filteredAccounts.map((account) => <option key={account.id} value={account.id}>{account.name}{account.isArchived ? " · Archived" : ""}</option>)}</select>{formErrorFor("accountId")}</label>
            <label className="form-field"><span>Symbol</span><input placeholder="EURUSD" autoCapitalize="characters" {...form.register("symbol")} />{formErrorFor("symbol")}</label>
            <label className="form-field"><span>Direction</span><select {...form.register("direction")}><option value="Long">Long</option><option value="Short">Short</option></select></label>
            <label className="form-field"><span>Session or time window</span><input list="trade-session-options" maxLength={40} placeholder="e.g. London / New York overlap" {...form.register("session")} /><datalist id="trade-session-options"><option value="Asia" /><option value="London" /><option value="NY AM" /><option value="NY PM" /></datalist>{formErrorFor("session")}</label>
            <label className="form-field"><span>Entry date and time</span><input type="datetime-local" {...form.register("entryAt")} />{formErrorFor("entryAt")}</label>
            <label className="form-field"><span>Exit date and time <small>(leave blank if open)</small></span><input type="datetime-local" {...form.register("exitAt")} />{formErrorFor("exitAt")}</label>
            <label className="form-field form-field-wide"><span>Playbook setup</span><select {...form.register("setupId", { onChange: () => form.setValue("setupName", "", { shouldDirty: true }) })}><option value="">No setup selected</option>{setups.map((setup) => <option key={setup.id} value={setup.id}>{setup.name}</option>)}</select></label>
            <label className="form-field form-field-wide"><span>Or enter your strategy</span><input maxLength={80} placeholder="e.g. Liquidity sweep and reclaim" {...form.register("setupName", { onChange: () => form.setValue("setupId", "", { shouldDirty: true }) })} />{formErrorFor("setupName")}<small className="field-hint">New strategy names are saved to your Playbook for reuse.</small></label>
          </div>
          {selectedSetup?.entryCriteria.length ? <div className="setup-checklist-prompt"><div><ListChecks size={15} /><span><b>{selectedSetup.name}</b><small>{selectedSetup.entryCriteria.length} entry criteria</small></span></div><button type="button" onClick={() => setChecklistSetupId(selectedSetup.id)}><ClipboardCheck size={14} /> Run pre-trade checklist</button></div> : null}
        </section>

        <section className="trade-form-section">
          <div className="trade-form-section-heading"><span className="trade-section-number">02</span><div><h2>Execution &amp; risk</h2><p>Record planned levels, execution prices, and your risk.</p></div></div>
          <div className="trade-form-grid">
            <label className="form-field"><span>Planned entry</span><input type="number" step="any" inputMode="decimal" {...form.register("plannedEntry", { valueAsNumber: true })} />{formErrorFor("plannedEntry")}</label>
            <label className="form-field"><span>Actual entry</span><input type="number" step="any" inputMode="decimal" {...form.register("actualEntry", { valueAsNumber: true })} />{formErrorFor("actualEntry")}</label>
            <label className="form-field"><span>Stop loss</span><input type="number" step="any" inputMode="decimal" {...form.register("stopLoss", { valueAsNumber: true })} />{formErrorFor("stopLoss")}</label>
            <label className="form-field"><span>Take profit</span><input type="number" step="any" inputMode="decimal" {...form.register("takeProfit", { valueAsNumber: true })} />{formErrorFor("takeProfit")}</label>
            <label className="form-field"><span>Actual exit <small>(leave blank if open)</small></span><input type="number" step="any" inputMode="decimal" {...form.register("actualExit", { valueAsNumber: true })} />{formErrorFor("actualExit")}</label>
            <label className="form-field"><span>Lot size</span><input type="number" step="any" min="0.01" inputMode="decimal" {...form.register("lotSize", { valueAsNumber: true })} />{formErrorFor("lotSize")}</label>
            <label className="form-field"><span>Initial risk ({currency})</span><input type="number" step="any" min="0.01" inputMode="decimal" {...form.register("initialRisk", { valueAsNumber: true })} />{formErrorFor("initialRisk")}</label>
            <label className="form-field"><span>Fees ({currency})</span><input type="number" step="any" min="0" inputMode="decimal" {...form.register("fees", { valueAsNumber: true })} />{formErrorFor("fees")}</label>
            <label className="form-field"><span>Gross P&amp;L ({currency})</span><input type="number" step="any" inputMode="decimal" {...form.register("grossPnl", { valueAsNumber: true })} />{formErrorFor("grossPnl")}</label>
            <label className="form-field"><span>Exit reason</span><input list="trade-exit-reasons" placeholder="Choose or add a reason" {...form.register("exitReason")} /><datalist id="trade-exit-reasons"><option value="TP hit" /><option value="SL hit" /><option value="Manual" /><option value="Breakeven" /><option value="Other" /></datalist></label>
          </div>
          <p className="trade-inline-note">Stop loss and take profit are checked against the selected direction. Net P&amp;L is calculated from gross P&amp;L minus fees.</p>
        </section>

        <section className="trade-form-section">
          <div className="trade-form-section-heading"><span className="trade-section-number">03</span><div><h2>Context &amp; psychology</h2><p>Capture the conditions and state of mind around the decision.</p></div></div>
          <div className="trade-form-grid">
            <label className="form-field"><span>Market condition</span><input list="market-condition-options" maxLength={80} placeholder="Choose or add a condition" {...form.register("marketCondition")} /><datalist id="market-condition-options"><option value="Trending" /><option value="Ranging" /><option value="High volatility" /><option value="News-driven" /></datalist></label>
            <label className="form-field"><span>Plan followed</span><select {...form.register("planFollowed", { setValueAs: (value) => value === "" ? null : value === "true" })}><option value="">Not recorded</option><option value="true">Yes</option><option value="false">No</option></select></label>
            <div className="form-field form-field-wide"><span>Pre-trade emotion</span><div className="emotion-chip-list">{emotionTags.map((tag) => <button type="button" key={tag.id} className={`emotion-select-chip${watched.preEmotion === tag.name ? " selected" : ""}`} aria-pressed={watched.preEmotion === tag.name} onClick={() => setEmotion("preEmotion", tag.name)}>{tag.name}</button>)}</div></div>
            <div className="form-field form-field-wide"><span>Post-trade emotion</span><div className="emotion-chip-list">{emotionTags.map((tag) => <button type="button" key={tag.id} className={`emotion-select-chip${watched.postEmotion === tag.name ? " selected" : ""}`} aria-pressed={watched.postEmotion === tag.name} onClick={() => setEmotion("postEmotion", tag.name)}>{tag.name}</button>)}</div></div>
            <div className="form-field form-field-wide"><span>Execution rating</span><div className="execution-rating" role="group" aria-label="Execution rating from one to five">{[1, 2, 3, 4, 5].map((rating) => <button type="button" key={rating} aria-label={`${rating} out of 5 stars`} aria-pressed={watched.executionRating === rating} onMouseEnter={() => setRatingPreview(rating)} onMouseLeave={() => setRatingPreview(null)} onFocus={() => setRatingPreview(rating)} onBlur={() => setRatingPreview(null)} onClick={() => form.setValue("executionRating", watched.executionRating === rating ? null : rating, { shouldDirty: true })}><Star size={20} fill={(ratingPreview ?? watched.executionRating ?? 0) >= rating ? "currentColor" : "none"} /></button>)}<small aria-live="polite">{ratingPreview ? `Preview ${ratingPreview}/5` : watched.executionRating ? `${watched.executionRating}/5` : "Not rated"}</small></div>{formErrorFor("executionRating")}</div>
            <div className="form-field form-field-wide"><span>Mistake tags</span><div className="mistake-chip-list">{mistakeTags.map((tag) => <button type="button" key={tag.id} className={`mistake-select-chip${selectedMistakes.includes(tag.id) ? " selected" : ""}`} aria-pressed={selectedMistakes.includes(tag.id)} onClick={() => toggleMistake(tag.id)}>{tag.name}</button>)}</div>{formErrorFor("mistakeTagIds")}</div>
          </div>
        </section>

        <section className="trade-form-section">
          <div className="trade-form-section-heading"><span className="trade-section-number">04</span><div><h2>Notes &amp; screenshots</h2><p>Keep the thesis, review notes, and chart images with the record.</p></div></div>
          <div className="trade-form-grid">
            <label className="form-field form-field-wide"><span>Pre-trade thesis</span><textarea rows={4} placeholder="What was the setup, context, and invalidation?" {...form.register("preTradeThesis")} />{formErrorFor("preTradeThesis")}</label>
            <label className="form-field form-field-wide"><span>Post-trade notes</span><textarea rows={4} placeholder="What went as planned? What would you review?" {...form.register("postTradeNotes")} />{formErrorFor("postTradeNotes")}</label>
            <div className="screenshot-upload-grid">
              <ScreenshotUpload label="Before entry" value={watched.beforeScreenshotUrl ?? null} onChange={(url) => form.setValue("beforeScreenshotUrl", url, { shouldDirty: true })} />
              <ScreenshotUpload label="After exit" value={watched.afterScreenshotUrl ?? null} onChange={(url) => form.setValue("afterScreenshotUrl", url, { shouldDirty: true })} />
            </div>
          </div>
        </section>

        {formError ? <p className="form-alert trade-form-alert" role="alert">{formError}</p> : null}
        <div className="trade-form-actions"><Link className="button button-secondary" href={`/app/trades${queryString ? `?${queryString}` : ""}`}><ArrowLeft size={14} /> Cancel</Link>{!tradeId ? <button className="button button-secondary" type="button" disabled={pending} onClick={() => submitWithMode("add-another")}><Save size={14} /> Save &amp; add another</button> : null}<button className="button button-primary" type="submit" disabled={pending}><Save size={14} />{pending ? "Saving…" : tradeId ? "Save changes" : "Save trade"}</button></div>
      </div>

      <aside className="trade-calculation-panel" aria-live="polite">
        <p className="eyebrow">LIVE CALCULATIONS</p><h2>Trade snapshot</h2>
        <div className="trade-calc-primary"><span>Net P&amp;L</span><b className={liveMetrics.netPnl == null ? "" : liveMetrics.netPnl > 0 ? "is-profit" : liveMetrics.netPnl < 0 ? "is-loss" : "is-flat"}>{formatMoney(liveMetrics.netPnl, currency)}</b></div>
        <div className="trade-calc-list">
          <div><span>R-Multiple</span><b className="mono">{liveMetrics.rMultiple == null ? "—" : `${liveMetrics.rMultiple > 0 ? "+" : ""}${liveMetrics.rMultiple.toFixed(2)}R`}</b></div>
          <div><span>Planned R:R</span><b className="mono">{liveMetrics.plannedRR == null ? "—" : `${liveMetrics.plannedRR.toFixed(2)}:1`}</b></div>
          <div><span>Actual R:R</span><b className={`mono${liveMetrics.actualRR == null ? "" : liveMetrics.actualRR > 0 ? " is-profit" : liveMetrics.actualRR < 0 ? " is-loss" : " is-flat"}`}>{liveMetrics.actualRR == null ? "—" : `${liveMetrics.actualRR > 0 ? "+" : ""}${liveMetrics.actualRR.toFixed(2)}:1`}</b></div>
          <div><span>Duration</span><b className="mono">{liveMetrics.durationLabel}</b></div>
          <div><span>Fees</span><b className="mono">{formatMoney(numberOrNull(watched.fees) ?? 0, currency)}</b></div>
        </div>
        <p className="trade-calc-footnote">Calculations update as you change the entry and exit details.</p>
      </aside>
    </form>
    {checklistSetup ? <PreTradeChecklist setupName={checklistSetup.name} criteria={checklistSetup.entryCriteria} onClose={() => setChecklistSetupId(null)} /> : null}
  </>;
}
