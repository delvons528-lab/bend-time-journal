"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowDownToLine, Check, FileUp, RotateCcw, Trash2 } from "lucide-react";
import { undoImportAction } from "@/app/app/import/actions";
import { autoMapHeaders, emptyImportMapping, IMPORT_FIELDS, mapCsvRows, parseCsv, validateImportMapping, type ImportMapping, type ImportSession, type ParsedCsv } from "@/lib/imports/csv";

type ImportAccount = { id: string; name: string; broker: string | null; currency: string; startingBalance: number; riskBalance: number };
type ImportTemplate = { id: string; broker: string; mappingJson: string };
type ImportBatchSummary = {
  id: string;
  fileName: string;
  rowCount: number;
  skippedCount: number;
  errorCount: number;
  importedAt: Date;
  account: { name: string; currency: string };
};
type SetupOption = { id: string; name: string };
type RowError = { lineNumber: number; errors: string[] };

const sessions: ImportSession[] = ["Asia", "London", "NY AM", "NY PM"];
const REQUIRED_FIELDS = IMPORT_FIELDS.filter((field) => field.required);

function applySavedMapping(template: ImportTemplate, currentHeaders: string[]) {
  const saved = JSON.parse(template.mappingJson) as { headers?: unknown; mapping?: unknown };
  if (!Array.isArray(saved.headers) || !saved.headers.every((header) => typeof header === "string")) return null;
  const savedHeaders = saved.headers as string[];
  const savedMapping = validateImportMapping(saved.mapping, savedHeaders.length);
  if (!savedMapping) return null;
  const next = emptyImportMapping();
  for (const { key } of IMPORT_FIELDS) {
    const sourceIndex = savedMapping[key];
    if (sourceIndex === null) continue;
    const header = savedHeaders[sourceIndex];
    const occurrence = savedHeaders.slice(0, sourceIndex).filter((item) => item === header).length;
    const matches = currentHeaders.flatMap((item, index) => item === header ? [index] : []);
    next[key] = matches[occurrence] ?? matches[0] ?? null;
  }
  return next;
}

function mappedCell(row: string[], mapping: ImportMapping, field: keyof ImportMapping) {
  const index = mapping[field];
  return index === null ? "—" : row[index] || "—";
}

export function ImportManager({
  accounts,
  templates,
  batches,
  setups,
  emotions,
  defaultRisk,
  riskUnit,
  timezone,
}: {
  accounts: ImportAccount[];
  templates: ImportTemplate[];
  batches: ImportBatchSummary[];
  setups: SetupOption[];
  emotions: string[];
  defaultRisk: number;
  riskUnit: "USD" | "PERCENT";
  timezone: string;
}) {
  const router = useRouter();
  const initialBroker = accounts[0]?.broker ?? "";
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [broker, setBroker] = useState(initialBroker);
  const [file, setFile] = useState<File | null>(null);
  const [csv, setCsv] = useState<ParsedCsv | null>(null);
  const [mapping, setMapping] = useState<ImportMapping>(emptyImportMapping());
  const [defaultSession, setDefaultSession] = useState<ImportSession>("London");
  const [risk, setRisk] = useState(String(defaultRisk));
  const [saveTemplate, setSaveTemplate] = useState(initialBroker.trim().length >= 2);
  const [templateId, setTemplateId] = useState("");
  const [message, setMessage] = useState("");
  const [rowErrors, setRowErrors] = useState<RowError[]>([]);
  const [pending, setPending] = useState(false);
  const [undoPendingId, setUndoPendingId] = useState("");
  const [undoConfirmId, setUndoConfirmId] = useState("");
  const savedEmotionNames = useMemo(() => new Set(emotions.map((emotion) => emotion.toLowerCase())), [emotions]);
  const selectedAccount = accounts.find((account) => account.id === accountId);
  const accountRiskBalance = selectedAccount && selectedAccount.riskBalance > 0 ? selectedAccount.riskBalance : selectedAccount?.startingBalance ?? 0;
  const riskAmount = riskUnit === "PERCENT" ? Number(risk) * accountRiskBalance / 100 : Number(risk);

  const mappedRows = useMemo(
    () => csv ? mapCsvRows(csv.rows, mapping, { session: defaultSession, risk: riskAmount, timezone }).map((row) => {
      const errors = [...row.errors];
      if (row.trade?.preEmotion && !savedEmotionNames.has(row.trade.preEmotion.toLowerCase())) errors.push(`Pre-trade emotion "${row.trade.preEmotion}" is not in your tags.`);
      if (row.trade?.postEmotion && !savedEmotionNames.has(row.trade.postEmotion.toLowerCase())) errors.push(`Post-trade emotion "${row.trade.postEmotion}" is not in your tags.`);
      return { ...row, trade: errors.length ? null : row.trade, errors };
    }) : [],
    [csv, mapping, defaultSession, riskAmount, timezone, savedEmotionNames],
  );
  const validRows = mappedRows.filter((row) => row.trade).length;
  const serverOnlyErrors = rowErrors.filter((serverRow) => {
    const previewRow = mappedRows.find((row) => row.lineNumber === serverRow.lineNumber);
    return !previewRow || previewRow.errors.join(" ") !== serverRow.errors.join(" ");
  });
  const canImport = Boolean(file && csv && accountId && validRows && REQUIRED_FIELDS.every(({ key }) => mapping[key] !== null));

  async function selectFile(nextFile: File | null) {
    setFile(nextFile);
    setCsv(null);
    setRowErrors([]);
    setMessage("");
    setTemplateId("");
    if (!nextFile) return;
    if (!nextFile.name.toLowerCase().endsWith(".csv")) {
      setMessage("Choose a .csv file.");
      return;
    }
    if (nextFile.size > 2 * 1024 * 1024) {
      setMessage("Choose a CSV file under 2 MB.");
      return;
    }
    try {
      const parsed = parseCsv(await nextFile.text());
      if (parsed.headers.length > 100) throw new Error("Keep the CSV to 100 columns or fewer.");
      if (parsed.rows.length > 5_000) throw new Error("Import up to 5,000 rows at a time.");
      setCsv(parsed);
      setMapping(autoMapHeaders(parsed.headers));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "This CSV could not be read.");
    }
  }

  function updateMapping(field: keyof ImportMapping, value: string) {
    setMapping((current) => ({ ...current, [field]: value === "" ? null : Number(value) }));
    setMessage("");
    setRowErrors([]);
  }

  function applyTemplate(id: string) {
    setTemplateId(id);
    const template = templates.find((item) => item.id === id);
    if (!template || !csv) {
      if (csv) setMapping(autoMapHeaders(csv.headers));
      setRowErrors([]);
      setMessage("");
      return;
    }
    try {
      const mapped = applySavedMapping(template, csv.headers);
      if (!mapped) throw new Error("This saved mapping is invalid.");
      setMapping(mapped);
      setBroker(template.broker);
      setSaveTemplate(true);
      setMessage("Saved mapping loaded. Check the column matches before importing.");
      setRowErrors([]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "This saved mapping could not be loaded.");
    }
  }

  async function submitImport() {
    if (!file || !csv || !canImport || pending) return;
    setPending(true);
    setMessage("");
    setRowErrors([]);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("accountId", accountId);
      body.set("defaultSession", defaultSession);
      body.set("defaultRisk", risk);
      body.set("broker", broker);
      body.set("saveTemplate", String(saveTemplate));
      body.set("mapping", JSON.stringify(mapping));
      const response = await fetch("/api/imports", { method: "POST", body });
      const result = await response.json() as { message?: string; errors?: RowError[] };
      setMessage(result.message ?? (response.ok ? "Import complete." : "The import could not be completed."));
      setRowErrors(result.errors ?? []);
      if (response.ok) router.refresh();
    } catch {
      setMessage("The import could not be completed. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  async function undoImport(id: string) {
    if (undoPendingId) return;
    setUndoPendingId(id);
    try {
      const result = await undoImportAction(id);
      setMessage(result.message ?? "");
      if (result.ok) router.refresh();
    } catch {
      setMessage("This import could not be undone. Refresh the page and try again.");
    } finally {
      setUndoPendingId("");
      setUndoConfirmId("");
    }
  }

  return <div className="app-page import-page">
    <div className="app-page-heading">
      <div><p className="eyebrow">PHASE 4 · DATA IMPORT</p><h1>Import trades</h1><p>Map a broker CSV, review the rows, then add them to one of your accounts.</p></div>
    </div>

    <div className="import-layout">
      <section className="journal-panel import-builder">
        <div className="journal-panel-heading"><div><p className="eyebrow">STEP 1</p><h2>Choose a file and account</h2></div><FileUp size={17} /></div>
        {accounts.length ? <>
          <div className="trade-form-grid import-options-grid">
            <label className="form-field"><span>Trading account</span><select value={accountId} onChange={(event) => {
              const nextId = event.target.value;
              const nextAccount = accounts.find((account) => account.id === nextId);
              const nextBroker = nextAccount?.broker ?? "";
              setAccountId(nextId);
              setBroker(nextBroker);
              setSaveTemplate(nextBroker.trim().length >= 2);
              setRowErrors([]);
              setMessage("");
            }}>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.name} · {account.currency}</option>)}
            </select></label>
            <label className="form-field"><span>CSV file</span><input type="file" accept=".csv,text/csv" onChange={(event) => void selectFile(event.target.files?.[0] ?? null)} /></label>
            <label className="form-field"><span>Default session or time window</span><input list="import-session-options" maxLength={40} value={defaultSession} onChange={(event) => { setDefaultSession(event.target.value); setRowErrors([]); setMessage(""); }} /><datalist id="import-session-options">{sessions.map((session) => <option key={session} value={session} />)}</datalist></label>
            <label className="form-field"><span>Default risk per trade ({riskUnit === "PERCENT" ? "% of balance" : selectedAccount?.currency ?? "amount"})</span><input type="number" min="0.01" step="any" value={risk} onChange={(event) => { setRisk(event.target.value); setRowErrors([]); setMessage(""); }} /></label>
          </div>
          {file ? <p className="import-file-note"><Check size={13} /> {file.name} · {(file.size / 1024).toFixed(1)} KB</p> : null}

          {csv ? <>
            <div className="import-section-heading"><div><p className="eyebrow">STEP 2</p><h2>Match the CSV columns</h2></div>
              {templates.length ? <label className="import-template-select"><span>Saved mapping</span><select value={templateId} onChange={(event) => applyTemplate(event.target.value)}><option value="">Choose a template</option>{templates.map((template) => <option key={template.id} value={template.id}>{template.broker}</option>)}</select></label> : null}
            </div>
            <div className="import-mapping-grid">
              {IMPORT_FIELDS.map((field) => <label className="form-field" key={field.key}>
                <span>{field.label}{field.required ? <b> · required</b> : null}</span>
                <select value={mapping[field.key] === null ? "" : String(mapping[field.key])} onChange={(event) => updateMapping(field.key, event.target.value)}>
                  <option value="">{field.required ? "Choose a column" : "Skip this field"}</option>
                  {csv.headers.map((header, index) => <option key={`${index}-${header}`} value={index}>{header || `Column ${index + 1}`}</option>)}
                </select>
              </label>)}
            </div>
            <div className="import-template-save">
              <label className="form-field"><span>Broker or mapping name</span><input value={broker} maxLength={80} onChange={(event) => setBroker(event.target.value)} placeholder="e.g. My broker" /></label>
              <label className="import-checkbox"><input type="checkbox" checked={saveTemplate} onChange={(event) => setSaveTemplate(event.target.checked)} /><span>Save or update this mapping for next time</span></label>
            </div>
            <div className="import-preview-heading"><div><p className="eyebrow">STEP 3</p><h2>Review before importing</h2></div><span>{validRows} of {csv.rows.length} rows ready</span></div>
            <div className="trade-table-scroll import-preview-scroll"><table className="trade-table import-preview-table">
              <thead><tr><th>Line</th><th>Symbol</th><th>Direction</th><th>Entry date</th><th>Entry</th><th>Exit</th><th>Net P&amp;L</th><th>Status</th></tr></thead>
              <tbody>{mappedRows.slice(0, 8).map((row, index) => {
                const source = csv.rows[index]?.cells ?? [];
                return <tr key={row.lineNumber}><td>{row.lineNumber}</td><td>{mappedCell(source, mapping, "symbol")}</td><td>{mappedCell(source, mapping, "direction")}</td><td>{mappedCell(source, mapping, "entryAt")}</td><td>{mappedCell(source, mapping, "actualEntry")}</td><td>{mappedCell(source, mapping, "actualExit")}</td><td>{mappedCell(source, mapping, "netPnl")}</td><td><span className={row.trade ? "import-row-valid" : "import-row-invalid"}>{row.trade ? "Ready" : row.errors[0] ?? "Needs review"}</span></td></tr>;
              })}</tbody>
            </table></div>
            {csv.rows.length > 8 ? <p className="import-preview-footnote">Showing the first 8 rows. All {csv.rows.length} rows are checked before import.</p> : null}
            {mappedRows.some((row) => row.errors.length) ? <div className="import-errors"><p><AlertCircle size={14} /> {mappedRows.filter((row) => row.errors.length).length} row{mappedRows.filter((row) => row.errors.length).length === 1 ? "" : "s"} have validation issues.</p><ul>{mappedRows.filter((row) => row.errors.length).slice(0, 10).map((row) => <li key={row.lineNumber}>Line {row.lineNumber}: {row.errors.join(" ")}</li>)}</ul></div> : null}
            {serverOnlyErrors.length ? <div className="import-errors"><p><AlertCircle size={14} /> {serverOnlyErrors.length} row{serverOnlyErrors.length === 1 ? "" : "s"} need attention{rowErrors.length >= 30 ? " (first 30 shown)" : ""}.</p><ul>{serverOnlyErrors.map((row) => <li key={row.lineNumber}>Line {row.lineNumber}: {row.errors.join(" ")}</li>)}</ul></div> : null}
            {message ? <p className={message.startsWith("Imported ") || message.startsWith("Import ") ? "form-success" : "form-alert"} role="status">{message}</p> : null}
            <div className="import-submit-row"><span>Rows with errors are skipped. Duplicate rows already in this account are skipped too.</span><button className="button button-primary" type="button" disabled={!canImport || pending} onClick={() => void submitImport()}>{pending ? "Importing…" : <><ArrowDownToLine size={14} /> Import {validRows} trade{validRows === 1 ? "" : "s"}</>}</button></div>
          </> : null}
          {!csv && message ? <p className={message.startsWith("Imported ") || message.startsWith("Import ") ? "form-success" : "form-alert"} role="status">{message}</p> : null}
          {!csv ? <p className="import-hint">Start with a CSV export. The entry date, symbol, direction, entry price, and lot size columns are required. Missing session and risk values use the defaults above.</p> : null}
        </> : <div className="journal-empty-state"><WalletCardsIcon /><p>Create an active account before importing trades.</p><Link href="/app/accounts">Go to accounts</Link></div>}
      </section>

      <section className="journal-panel import-help-panel">
        <div className="journal-panel-heading"><div><p className="eyebrow">CSV GUIDE</p><h2>What gets imported</h2></div><FileUp size={17} /></div>
        <p>Imports can include open or closed trades. Choose the matching columns for the fields your broker provides.</p>
        <ul><li>Dates without a time zone use your profile time zone. ISO dates, Excel date numbers, and unambiguous slash or dot dates are supported. Convert ambiguous dates to YYYY-MM-DD.</li><li>Long/Buy and Short/Sell are treated as equivalent directions.</li><li>Missing session and initial risk use the defaults selected above.</li><li>Strategy names are added to your Playbook when needed. Emotion names must match your saved emotion tags.</li><li>Each import can be undone from the history below.</li></ul>
        {setups.length || emotions.length ? <p className="import-setup-note">Active setups: {setups.map((setup) => setup.name).join(", ") || "none"}. Emotion tags: {emotions.join(", ") || "none"}.</p> : null}
      </section>
    </div>

    <section className="journal-panel import-history-panel">
      <div className="journal-panel-heading"><div><p className="eyebrow">RECENT ACTIVITY</p><h2>Import history</h2></div><RotateCcw size={17} /></div>
      {batches.length ? <div className="trade-table-scroll"><table className="trade-table import-history-table"><thead><tr><th>File</th><th>Account</th><th>Imported</th><th>Added</th><th>Skipped</th><th>Errors</th><th /></tr></thead>
        <tbody>{batches.map((batch) => <tr key={batch.id}><td>{batch.fileName}</td><td>{batch.account.name}</td><td>{new Date(batch.importedAt).toLocaleString()}</td><td>{batch.rowCount}</td><td>{batch.skippedCount}</td><td>{batch.errorCount}</td><td className="import-history-action">
          {undoConfirmId === batch.id ? <span className="import-undo-confirm"><button className="button-danger-quiet" type="button" disabled={undoPendingId === batch.id} onClick={() => void undoImport(batch.id)}>{undoPendingId === batch.id ? "Undoing…" : "Confirm undo"}</button><button className="text-button" type="button" onClick={() => setUndoConfirmId("")}>Cancel</button></span> : <button className="button-danger-quiet" type="button" onClick={() => setUndoConfirmId(batch.id)}><Trash2 size={13} /> Undo</button>}
        </td></tr>)}</tbody>
      </table></div> : <div className="journal-empty-state compact"><p>No CSV imports yet. Your completed imports will appear here.</p></div>}
    </section>
  </div>;
}

function WalletCardsIcon() {
  return <span aria-hidden="true" className="import-empty-icon"><FileUp size={19} /></span>;
}
