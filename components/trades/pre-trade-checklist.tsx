"use client";

import { useState } from "react";
import { Check, ListChecks, X } from "lucide-react";

export function PreTradeChecklist({
  setupName,
  criteria,
  onClose,
  onStart,
}: {
  setupName: string;
  criteria: { id: string; label: string }[];
  onClose: () => void;
  onStart?: () => void;
}) {
  const [checked, setChecked] = useState<string[]>([]);
  const ready = criteria.length > 0 && checked.length === criteria.length;

  return <div className="trade-modal-backdrop" role="presentation">
    <section className="trade-checklist-modal" role="dialog" aria-modal="true" aria-labelledby="pretrade-title">
      <button className="trade-modal-close" type="button" aria-label="Close checklist" onClick={onClose}><X size={17} /></button>
      <span className="trade-modal-icon"><ListChecks size={19} /></span>
      <p className="eyebrow">BEFORE YOU ENTER</p>
      <h2 id="pretrade-title">{setupName}</h2>
      <p className="trade-modal-copy">Review each rule before you commit to the setup.</p>
      <div className="pretrade-check-items">
        {criteria.map((criterion) => {
          const active = checked.includes(criterion.id);
          return <label key={criterion.id} className={active ? "is-checked" : ""}>
            <input type="checkbox" checked={active} onChange={(event) => setChecked((current) => event.target.checked ? [...current, criterion.id] : current.filter((id) => id !== criterion.id))} />
            <span>{active ? <Check size={13} /> : null}</span>
            <b>{criterion.label}</b>
          </label>;
        })}
      </div>
      {ready ? <p className="checklist-ready"><Check size={14} /> Ready to enter</p> : <p className="checklist-count">{checked.length} of {criteria.length} conditions confirmed</p>}
      <button className="button button-primary checklist-done" type="button" disabled={!ready} onClick={onStart ?? onClose}>{ready ? onStart ? "Start trade from checklist" : "Return to trade" : "Check each condition"}</button>
    </section>
  </div>;
}
