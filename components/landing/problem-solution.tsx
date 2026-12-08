import { AlertTriangle, ArrowRight, BarChart3, BrainCircuit, ShieldAlert } from "lucide-react";
import { Reveal } from "@/components/landing/reveal";

const items = [
  { icon: BrainCircuit, problem: "You repeat the same mistakes", solution: "Tag each one and see its dollar cost over time.", tag: "Early entry · −$184" },
  { icon: BarChart3, problem: "You don't know which setups pay", solution: "Compare performance by setup, session, and weekday.", tag: "London retest · +6.4R" },
  { icon: ShieldAlert, problem: "One rough day can break your rules", solution: "Keep daily and max drawdown limits visible.", tag: "Daily limit · 57% used" },
];

export function ProblemSolution() {
  return (
    <section className="problem-section section-pad">
      <div className="wrap">
        <Reveal><div className="problem-intro"><p className="eyebrow">From reaction to review</p><h2>Bring the whole trade into focus.</h2><p>A journal should help you see the pattern behind the outcome.</p></div></Reveal>
        <div className="problem-grid">
          {items.map((item, index) => <Reveal key={item.problem} delay={index * 0.07}>
            <article className="problem-card">
              <div className="problem-icon"><item.icon size={18} /></div>
              <p className="problem-label"><AlertTriangle size={13} /> THE FRICTION</p>
              <h3>{item.problem}</h3>
              <div className="problem-arrow"><ArrowRight size={15} /></div>
              <p className="solution-copy">{item.solution}</p>
              <span className="solution-chip">{item.tag}</span>
            </article>
          </Reveal>)}
        </div>
      </div>
    </section>
  );
}
