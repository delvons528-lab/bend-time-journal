"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, KeyRound, Palette, Plus, Save, ShieldCheck, Tag as TagIcon, Trash2, X } from "lucide-react";
import { changePasswordAction, deleteTagAction, savePreferencesAction, saveTagAction } from "@/app/app/settings/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import type { ActionResult } from "@/types";

type Preferences = { timezone: string; baseCurrency: string; riskUnit: string; defaultRisk: number };
type SettingsTag = { id: string; name: string; type: string; position: number };

const timezoneOptions = ["Africa/Nairobi", "UTC", "Europe/London", "America/New_York", "Asia/Tokyo", "Australia/Sydney"];
const currencies = ["USD", "EUR", "GBP", "KES", "JPY", "AUD", "CAD", "CHF"];

export function SettingsManager({
  email,
  hasPassword,
  preferences,
  tags,
  accountCount,
  tradeCount,
}: {
  email: string;
  hasPassword: boolean;
  preferences: Preferences;
  tags: SettingsTag[];
  accountCount: number;
  tradeCount: number;
}) {
  return <div className="app-page phase5-page">
    <div className="app-page-heading"><div><p className="eyebrow">WORKSPACE CONTROL</p><h1>Settings</h1><p>Set reporting preferences, manage your tags, and control account access and exports.</p></div></div>
    <div className="settings-layout">
      <PreferencesPanel initial={preferences} />
      <section className="journal-panel settings-appearance-panel">
        <div className="journal-panel-heading"><div><p className="eyebrow">APPEARANCE</p><h2>Color theme</h2></div><Palette size={17} /></div>
        <div className="settings-theme-control"><div><b>Workspace theme</b><p>Choose light or dark mode for this browser.</p></div><ThemeToggle /></div>
        <p className="settings-helper">Your choice is saved in this browser and does not change other devices.</p>
      </section>
      <TagManager tags={tags} />
      <SecurityPanel email={email} hasPassword={hasPassword} />
      <section className="journal-panel settings-data-panel">
        <div className="journal-panel-heading"><div><p className="eyebrow">DATA CONTROLS</p><h2>Download and manage journal data</h2></div><Download size={17} /></div>
        <div className="settings-data-card"><div><b>Trade log backup</b><p>Download all trades from all accounts as a CSV file. This includes trade fields and notes.</p><small>{tradeCount.toLocaleString()} trades across {accountCount} accounts</small></div><a className="button button-primary" href="/api/trades/export?account=all&amp;range=all"><Download size={14} /> Download CSV</a></div>
        <div className="settings-data-links"><Link href="/app/import">Import history and undo</Link><Link href="/app/accounts">Manage accounts</Link><Link href="/app/trades">Review or remove individual trades</Link></div>
      </section>
    </div>
  </div>;
}

function PreferencesPanel({ initial }: { initial: Preferences }) {
  const router = useRouter();
  const [timezone, setTimezone] = useState(initial.timezone);
  const [baseCurrency, setBaseCurrency] = useState(initial.baseCurrency);
  const [riskUnit, setRiskUnit] = useState(initial.riskUnit);
  const [defaultRisk, setDefaultRisk] = useState(String(initial.defaultRisk));
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, setPending] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      const next = await savePreferencesAction({ timezone, baseCurrency, riskUnit, defaultRisk });
      setResult(next);
      if (next.ok) router.refresh();
    } catch {
      setResult({ ok: false, message: "Preferences could not be saved. Try again." });
    } finally {
      setPending(false);
    }
  }

  return <section className="journal-panel settings-preferences-panel">
    <div className="journal-panel-heading"><div><p className="eyebrow">PREFERENCES</p><h2>Reporting and risk defaults</h2></div><Save size={17} /></div>
    <form className="settings-form-grid" onSubmit={save}>
      <label className="form-field"><span>Timezone</span><select value={timezone} onChange={(event) => setTimezone(event.target.value)}>{timezoneOptions.map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}{!timezoneOptions.includes(timezone) ? <option value={timezone}>{timezone}</option> : null}</select>{fieldError(result, "timezone")}</label>
      <label className="form-field"><span>Base currency</span><select value={baseCurrency} onChange={(event) => setBaseCurrency(event.target.value)}>{currencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}{!currencies.includes(baseCurrency) ? <option value={baseCurrency}>{baseCurrency}</option> : null}</select>{fieldError(result, "baseCurrency")}</label>
      <label className="form-field"><span>Risk unit</span><select value={riskUnit} onChange={(event) => setRiskUnit(event.target.value)}><option value="USD">Account currency</option><option value="PERCENT">Percent of balance</option></select>{fieldError(result, "riskUnit")}</label>
      <label className="form-field"><span>Default risk per trade</span><input type="number" min="0.01" step="any" value={defaultRisk} onChange={(event) => setDefaultRisk(event.target.value)} />{fieldError(result, "defaultRisk")}</label>
      <p className="settings-helper settings-form-wide">Timezone controls date grouping. Base currency sets the default for new accounts and empty all-account reports. Default risk is suggested when you add or import a trade; percentage risk uses current account balance, falling back to its starting balance.</p>
      {result ? <p className={result.ok ? "form-success settings-form-wide" : "form-alert settings-form-wide"} role="status">{result.message}</p> : null}
      <div className="settings-form-wide settings-submit-row"><button className="button button-primary" type="submit" disabled={pending}><Save size={14} /> {pending ? "Saving..." : "Save preferences"}</button></div>
    </form>
  </section>;
}

function TagManager({ tags }: { tags: SettingsTag[] }) {
  const router = useRouter();
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("Mistake");
  const [editingId, setEditingId] = useState("");
  const [editingName, setEditingName] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const mistakes = tags.filter((tag) => tag.type === "Mistake");
  const emotions = tags.filter((tag) => tag.type === "Emotion");

  async function saveTag(id: string | null, name: string, type: string) {
    if (pending) return;
    setPending(true);
    try {
      const result = await saveTagAction(id, { name, type });
      setMessage(result.message ?? "");
      if (result.ok) {
        if (!id) setNewName("");
        setEditingId("");
        router.refresh();
      }
    } catch {
      setMessage("The tag could not be saved. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function removeTag(tag: SettingsTag) {
    if (pending || !window.confirm(`Delete the ${tag.type.toLowerCase()} tag "${tag.name}"?`)) return;
    setPending(true);
    try {
      const result = await deleteTagAction(tag.id);
      setMessage(result.message ?? "");
      if (result.ok) router.refresh();
    } catch {
      setMessage("The tag could not be deleted. Try again.");
    } finally {
      setPending(false);
    }
  }

  function tagList(title: string, items: SettingsTag[]) {
    return <div className="settings-tag-group"><h3>{title}<span>{items.length}</span></h3>{items.length ? <div className="settings-tag-list">{items.map((tag) => <div className="settings-tag-row" key={tag.id}>
      {editingId === tag.id ? <><input aria-label={`Rename ${tag.name}`} value={editingName} maxLength={40} onChange={(event) => setEditingName(event.target.value)} /><button className="button button-primary button-small" type="button" disabled={pending} onClick={() => void saveTag(tag.id, editingName, tag.type)}>Save</button><button className="icon-button" type="button" aria-label="Cancel rename" onClick={() => setEditingId("")}><X size={14} /></button></> : <><span>{tag.name}</span><button className="text-button" type="button" onClick={() => { setEditingId(tag.id); setEditingName(tag.name); setMessage(""); }}>Rename</button><button className="settings-tag-delete" type="button" aria-label={`Delete ${tag.name}`} disabled={pending} onClick={() => void removeTag(tag)}><Trash2 size={13} /></button></>}
    </div>)}</div> : <p className="settings-empty-tags">No {title.toLowerCase()} tags yet.</p>}</div>;
  }

  return <section className="journal-panel settings-tags-panel">
    <div className="journal-panel-heading"><div><p className="eyebrow">JOURNAL LABELS</p><h2>Mistake and emotion tags</h2></div><TagIcon size={17} /></div>
    <p className="settings-section-copy">Tags appear in trade forms and analytics. Rename a mistake tag to keep its historical links. A mistake tag in use cannot be deleted.</p>
    <form className="settings-add-tag" onSubmit={(event) => { event.preventDefault(); void saveTag(null, newName, newType); }}>
      <label className="form-field"><span>Tag name</span><input value={newName} maxLength={40} onChange={(event) => setNewName(event.target.value)} placeholder="e.g. Chased the move" /></label>
      <label className="form-field"><span>Tag type</span><select value={newType} onChange={(event) => setNewType(event.target.value)}><option value="Mistake">Mistake</option><option value="Emotion">Emotion</option></select></label>
      <button className="button button-primary" type="submit" disabled={pending}><Plus size={14} /> Add tag</button>
    </form>
    {message ? <p className={message.endsWith(".") && (message.includes("created") || message.includes("updated") || message.includes("deleted")) ? "form-success" : "form-alert"} role="status">{message}</p> : null}
    <div className="settings-tag-groups">{tagList("Mistake tags", mistakes)}{tagList("Emotion tags", emotions)}</div>
  </section>;
}

function SecurityPanel({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);

  async function updatePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      const result = await changePasswordAction({ currentPassword, password, confirmPassword });
      setMessage(result.message ?? "");
      setSuccess(result.ok);
      if (result.ok) {
        setCurrentPassword("");
        setPassword("");
        setConfirmPassword("");
        router.refresh();
      }
    } catch {
      setMessage("Password could not be changed. Try again.");
      setSuccess(false);
    } finally {
      setPending(false);
    }
  }

  return <section className="journal-panel settings-security-panel">
    <div className="journal-panel-heading"><div><p className="eyebrow">SECURITY</p><h2>Password and sign-in</h2></div><ShieldCheck size={17} /></div>
    <div className="settings-security-identity"><KeyRound size={15} /><span>Signed in as <b>{email || "your account"}</b></span></div>
    <form className="settings-password-form" onSubmit={updatePassword}>
      {hasPassword ? <label className="form-field"><span>Current password</span><input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label> : <p className="settings-helper">No password is set for this account. Add one to allow password sign-in.</p>}
      <label className="form-field"><span>New password</span><input type="password" autoComplete="new-password" minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
      <label className="form-field"><span>Confirm new password</span><input type="password" autoComplete="new-password" minLength={8} maxLength={72} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></label>
      {message ? <p className={success ? "form-success" : "form-alert"} role="status">{message}</p> : null}
      <button className="button button-primary" type="submit" disabled={pending}><KeyRound size={14} /> {pending ? "Updating..." : hasPassword ? "Change password" : "Add password"}</button>
    </form>
    <p className="settings-helper">Sign out from the account menu when you finish on a shared device.</p>
  </section>;
}

function fieldError(result: ActionResult | null, name: string) {
  const message = result?.fieldErrors?.[name]?.[0];
  return message ? <small className="field-error">{message}</small> : null;
}
