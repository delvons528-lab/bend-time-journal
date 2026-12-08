import { ArrowDown, ArrowUpRight, BookOpenCheck, FilePlus2, FolderKanban, SlidersHorizontal } from "lucide-react";
import { Reveal } from "@/components/landing/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

const steps = [
  { icon: SlidersHorizontal, title: "Set your guardrails", description: "Add accounts, balances, and the risk limits you want to keep in sight." },
  { icon: FilePlus2, title: "Log or import trades", description: "Capture each trade as it happens or bring in a broker CSV to get started." },
  { icon: BookOpenCheck, title: "Review the decisions", description: "Use tags and case studies to connect your plan with the outcome." },
  { icon: FolderKanban, title: "Refine your playbook", description: "Use the patterns in your own data to make your process more specific." },
];

export function HowItWorks() {
  return (
    <section className="section-pad how-section" id="how-it-works">
      <div className="wrap">
        <Reveal><SectionHeading eyebrow="A steady review loop" title="From trade to better questions." centered>One simple rhythm for building a clearer picture of your process.</SectionHeading></Reveal>
        <div className="steps-grid">{steps.map((step, index) => <Reveal key={step.title} delay={index * 0.07}>
          <article className="step-card"><div className="step-top"><span className="step-number">0{index + 1}</span><span className="step-icon"><step.icon size={18} /></span></div><h3>{step.title}</h3><p>{step.description}</p>{index < steps.length - 1 ? <span className="step-connector" aria-hidden="true"><ArrowUpRight size={15} /></span> : <span className="step-connector final" aria-hidden="true"><ArrowDown size={15} /></span>}</article>
        </Reveal>)}</div>
      </div>
    </section>
  );
}
