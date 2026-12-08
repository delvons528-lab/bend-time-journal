"use client";

import { useState } from "react";
import { Check, Circle, ListChecks, RotateCcw } from "lucide-react";
import { playbookCriteria } from "@/lib/mock-data";
import { Reveal } from "@/components/landing/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

export function Playbook() {
  const [checked, setChecked] = useState<boolean[]>(playbookCriteria.map(() => false));
  const complete = checked.every(Boolean);

  function toggle(index: number) {
    setChecked((current) => current.map((value, i) => i === index ? !value : value));
  }

  return (
    <section className="section-pad playbook-section" id="playbook">
      <div className="wrap">
        <Reveal><SectionHeading eyebrow="Your process, in writing" title="Make the checklist part of the setup." centered>Define what a valid entry looks like, then check your conditions before the trade.</SectionHeading></Reveal>
        <Reveal className="playbook-card-wrap">
          <article className="playbook-card">
            <div className="playbook-side">
              <span className="playbook-symbol"><ListChecks size={20} /></span>
              <span className="playbook-tag">SETUP PLAYBOOK</span>
              <h3>London Breakout Retest</h3>
              <p>Trade a clear break of the London range after price returns to test the level with momentum and structure intact.</p>
              <div className="playbook-meta"><span>Preferred session</span><b>London open</b></div>
              <div className="playbook-meta"><span>Minimum planned R:R</span><b className="mono">1:2.0</b></div>
            </div>
            <div className="checklist-side">
              <div className="checklist-head"><div><span className="dash-overline">PRE-TRADE CHECKLIST</span><h4>Entry criteria</h4></div><button type="button" className="reset-checks" onClick={() => setChecked(playbookCriteria.map(() => false))} aria-label="Reset checklist"><RotateCcw size={14} /></button></div>
              <div className="checklist-items">{playbookCriteria.map((criterion, index) => <label className={`checklist-item${checked[index] ? " checked" : ""}`} key={criterion}>
                <input type="checkbox" checked={checked[index]} onChange={() => toggle(index)} />
                <span className="custom-check" aria-hidden="true">{checked[index] ? <Check size={13} /> : <Circle size={13} />}</span>
                <span>{criterion}</span>
              </label>)}</div>
              <div className={`checklist-status${complete ? " ready" : ""}`} role="status"><span className="status-symbol">{complete ? <Check size={15} /> : <Circle size={14} />}</span><div><strong>{complete ? "Ready to enter" : "Checklist incomplete"}</strong><small>{complete ? "All conditions have been reviewed." : `${checked.filter(Boolean).length} of ${checked.length} criteria confirmed`}</small></div><span className="status-count">{checked.filter(Boolean).length}/{checked.length}</span></div>
            </div>
          </article>
          <p className="preview-caption"><span className="caption-dot" /> Interactive preview <span>·</span> Click the criteria to try it</p>
        </Reveal>
      </div>
    </section>
  );
}
