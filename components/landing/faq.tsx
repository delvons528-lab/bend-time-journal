import { ChevronDown } from "lucide-react";
import { faqItems } from "@/lib/mock-data";
import { Reveal } from "@/components/landing/reveal";
import { SectionHeading } from "@/components/landing/section-heading";

export function FAQ() {
  return (
    <section className="section-pad faq-section" id="faq">
      <div className="wrap faq-layout">
        <Reveal className="faq-intro"><SectionHeading eyebrow="Good to know" title="Questions, answered.">A few details about the journal and the examples on this page.</SectionHeading><p className="faq-aside">Support details will be available when the journal launches.</p></Reveal>
        <Reveal className="faq-list-wrap" delay={0.08}><div className="faq-list">{faqItems.map((item, index) => <details className="faq-item" key={item.question} open={index === 0}><summary><span>{item.question}</span><ChevronDown size={17} /></summary><p>{item.answer}</p></details>)}</div></Reveal>
      </div>
    </section>
  );
}
