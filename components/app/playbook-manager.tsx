"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Check, ClipboardCheck, ListChecks, Plus, Power, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PreTradeChecklist } from "@/components/trades/pre-trade-checklist";
import { createSetupAction, deleteSetupAction, setSetupActiveAction, updateSetupAction } from "@/app/app/playbook/actions";
import type { GroupMetric } from "@/lib/analytics/data";

type Setup = {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  entryCriteria: { id: string; label: string; position: number }[];
  stats: GroupMetric | null;
};

type Draft = { name: string; description: string; entryCriteria: string[] };
const emptyDraft: Draft = { name: "", description: "", entryCriteria: ["", "", ""] };

function money(value: number, currency: string | null) {
  if (!currency) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
}

export function PlaybookManager({ setups, currency, queryString }: { setups: Setup[]; currency: string | null; queryString: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [checklistSetup, setChecklistSetup] = useState<Setup | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const editing = setups.find((setup) => setup.id === editingId) ?? null;

  function startCreate() {
    setEditingId(null);
    setDraft({ ...emptyDraft, entryCriteria: ["", "", ""] });
    setError("");
  }
  function startEdit(setup: Setup) {
    setEditingId(setup.id);
    setDraft({ name: setup.name, description: setup.description, entryCriteria: setup.entryCriteria.map((criterion) => criterion.label) });
    setError("");
  }
  function closeEditor() { setDraft(null); setEditingId(null); setError(""); }
  function updateCriterion(index: number, value: string) {
    setDraft((current) => current ? { ...current, entryCriteria: current.entryCriteria.map((criterion, i) => i === index ? value : criterion) } : current);
  }
  function moveCriterion(index: number, amount: -1 | 1) {
    setDraft((current) => {
      if (!current) return current;
      const target = index + amount;
      if (target < 0 || target >= current.entryCriteria.length) return current;
      const next = [...current.entryCriteria];
      [next[index], next[target]] = [next[target] ?? "", next[index] ?? ""];
      return { ...current, entryCriteria: next };
    });
  }
  function dropCriterion(index: number) {
    setDraft((current) => current ? { ...current, entryCriteria: current.entryCriteria.filter((_, i) => i !== index) } : current);
  }
  function addCriterion() {
    setDraft((current) => current && current.entryCriteria.length < 50 ? { ...current, entryCriteria: [...current.entryCriteria, ""] } : current);
  }
  function save() {
    if (!draft) return;
    setError("");
    const input = { ...draft, entryCriteria: draft.entryCriteria.map((criterion) => criterion.trim()).filter(Boolean) };
    startTransition(async () => {
      const result = editing ? await updateSetupAction(editing.id, input) : await createSetupAction(input);
      if (!result.ok) { setError(result.message ?? "Review the setup and try again."); return; }
      toast.success(result.message ?? "Setup saved.");
      closeEditor();
      router.refresh();
    });
  }
  function toggleActive(setup: Setup) {
    startTransition(async () => {
      const result = await setSetupActiveAction(setup.id, !setup.isActive);
      if (!result.ok) { toast.error(result.message ?? "Setup could not be updated."); return; }
      toast.success(result.message);
      router.refresh();
    });
  }
  function removeSetup(setup: Setup) {
    if (!window.confirm("Delete " + setup.name + "? Setups used by trades cannot be deleted.")) return;
    startTransition(async () => {
      const result = await deleteSetupAction(setup.id);
      if (!result.ok) { toast.error(result.message ?? "Setup could not be deleted."); return; }
      toast.success(result.message);
      router.refresh();
    });
  }

  return <>
    <div className="app-page-heading"><div><p className="eyebrow">YOUR JOURNAL / SETUP LIBRARY</p><h1>Playbook</h1><p>Keep entry rules close to the trades they are meant to guide.</p></div><button className="button button-primary app-page-cta" type="button" onClick={startCreate}><Plus size={15} /> New setup</button></div>
    {setups.length ? <div className="playbook-card-grid">{setups.map((setup) => <article className={"playbook-setup-card" + (!setup.isActive ? " is-inactive" : "")} key={setup.id}>
      <div className="playbook-card-heading"><span className="playbook-card-icon"><ListChecks size={17} /></span><span className={"setup-status-pill" + (setup.isActive ? " active" : "")}>{setup.isActive ? "Active" : "Inactive"}</span></div>
      <p className="eyebrow">{setup.entryCriteria.length} ENTRY RULE{setup.entryCriteria.length === 1 ? "" : "S"}</p>
      <h2><Link href={"/app/playbook/" + encodeURIComponent(setup.id) + (queryString ? "?" + queryString : "")}>{setup.name}</Link></h2>
      <p className="playbook-description">{setup.description || "No setup notes yet."}</p>
      <div className="playbook-stat-grid">
        <div><span>Trades</span><b>{setup.stats?.trades ?? 0}</b></div>
        <div><span>Win rate</span><b>{setup.stats?.trades ? setup.stats.winRate.toFixed(0) + "%" : "—"}</b></div>
        <div><span>Avg R</span><b>{setup.stats?.avgR == null ? "—" : (setup.stats.avgR > 0 ? "+" : "") + setup.stats.avgR.toFixed(2) + "R"}</b></div>
        <div><span>Net P&amp;L</span><b className={(setup.stats?.netPnl ?? 0) > 0 ? "is-profit" : (setup.stats?.netPnl ?? 0) < 0 ? "is-loss" : ""}>{money(setup.stats?.netPnl ?? 0, currency)}</b></div>
      </div>
      <div className="playbook-card-actions">
        <button type="button" onClick={() => setChecklistSetup(setup)} disabled={!setup.entryCriteria.length}><ClipboardCheck size={14} /> Checklist</button>
        <button type="button" onClick={() => startEdit(setup)}><Save size={14} /> Edit</button>
        <button type="button" onClick={() => toggleActive(setup)} disabled={pending}><Power size={14} /> {setup.isActive ? "Deactivate" : "Activate"}</button>
        <button type="button" className="danger" onClick={() => removeSetup(setup)} disabled={pending} aria-label={"Delete " + setup.name}><Trash2 size={14} /></button>
      </div>
    </article>)}</div> : <section className="journal-empty-state playbook-empty"><ListChecks size={22} /><h2>Start your playbook</h2><p>Add a setup and its entry rules. They will be available in every new trade form.</p><button className="button button-primary" type="button" onClick={startCreate}><Plus size={14} /> Create a setup</button></section>}

    {draft ? <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeEditor(); }}>
      <section className="workspace-modal playbook-editor-modal" role="dialog" aria-modal="true" aria-labelledby="playbook-editor-title">
        <div className="workspace-modal-heading"><div><p className="eyebrow">PLAYBOOK SETUP</p><h2 id="playbook-editor-title">{editing ? "Edit setup" : "Create a setup"}</h2></div><button type="button" aria-label="Close editor" onClick={closeEditor}><X size={17} /></button></div>
        <label className="form-field"><span>Setup name</span><input value={draft.name} maxLength={80} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="London Breakout Retest" /></label>
        <label className="form-field"><span>Description</span><textarea value={draft.description} maxLength={500} rows={3} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="When and why this setup is valid" /></label>
        <div className="form-field"><span>Entry criteria <small>(drag to reorder, up/down arrows also work)</small></span><div className="playbook-criteria-list">
          {draft.entryCriteria.map((criterion, index) => <div className={"playbook-criterion-row" + (dragIndex === index ? " dragging" : "")} key={index} draggable onDragStart={() => setDragIndex(index)} onDragOver={(event) => event.preventDefault()} onDrop={() => {
            if (dragIndex === null || dragIndex === index) return;
            setDraft((current) => {
              if (!current) return current;
              const next = [...current.entryCriteria];
              const [moved] = next.splice(dragIndex, 1);
              next.splice(index, 0, moved ?? "");
              return { ...current, entryCriteria: next };
            });
            setDragIndex(null);
          }} onDragEnd={() => setDragIndex(null)}>
            <span className="criterion-grip" aria-hidden="true">⋮⋮</span><input aria-label={"Entry criterion " + (index + 1)} value={criterion} maxLength={160} onChange={(event) => updateCriterion(index, event.target.value)} placeholder={"Rule " + (index + 1)} />
            <button type="button" disabled={index === 0} onClick={() => moveCriterion(index, -1)} aria-label={"Move rule " + (index + 1) + " up"}><ArrowUp size={13} /></button><button type="button" disabled={index === draft.entryCriteria.length - 1} onClick={() => moveCriterion(index, 1)} aria-label={"Move rule " + (index + 1) + " down"}><ArrowDown size={13} /></button><button className="remove-criterion" type="button" onClick={() => dropCriterion(index)} aria-label={"Remove rule " + (index + 1)}><X size={13} /></button>
          </div>)}
        </div>{draft.entryCriteria.length < 50 ? <button className="text-link" type="button" onClick={addCriterion}><Plus size={13} /> Add criterion</button> : <small className="field-hint">A setup can have up to 50 criteria.</small>}</div>
        {error ? <p className="form-alert" role="alert">{error}</p> : null}
        <div className="workspace-modal-actions"><button type="button" className="button button-secondary" onClick={closeEditor}>Cancel</button><button type="button" className="button button-primary" disabled={pending} onClick={save}><Check size={14} /> {pending ? "Saving…" : editing ? "Save changes" : "Create setup"}</button></div>
      </section>
    </div> : null}
    {checklistSetup ? <PreTradeChecklist setupName={checklistSetup.name} criteria={checklistSetup.entryCriteria} onClose={() => setChecklistSetup(null)} onStart={() => {
      const query = new URLSearchParams(queryString);
      query.set("setupId", checklistSetup.id);
      setChecklistSetup(null);
      router.push("/app/trades/new?" + query.toString());
    }} /> : null}
  </>;
}
