import { Brain, Calculator, FileUp, Layers3, ListChecks, NotebookPen, PanelsTopLeft, ShieldCheck } from "lucide-react";
import { features } from "@/lib/mock-data";
import { Reveal } from "@/components/landing/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

const icons = { NotebookPen, Calculator, Layers3, Brain, PanelsTopLeft, FileUp, ListChecks, ShieldCheck };

export function Features() {
  return (
    <section className="section-pad features-section" id="features">
      <div className="wrap">
        <Reveal><SectionHeading eyebrow="A journal built around the full trade" title="Everything you need to review with intention." centered>Capture the plan, the execution, and the lesson in one steady workflow.</SectionHeading></Reveal>
        <div className="features-grid">
          {features.map((feature, index) => {
            const Icon = icons[feature.icon as keyof typeof icons];
            return <Reveal key={feature.title} delay={(index % 4) * 0.045}>
              <article className="feature-card">
                <span className="feature-icon"><Icon size={19} strokeWidth={1.8} /></span>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
                <span className="feature-index">0{index + 1}</span>
              </article>
            </Reveal>;
          })}
        </div>
      </div>
    </section>
  );
}
