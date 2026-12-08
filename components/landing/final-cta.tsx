import Link from "next/link";
import { ArrowUpRight, MoveUpRight } from "lucide-react";
import { Reveal } from "@/components/landing/reveal";

export function FinalCTA() {
  return (
    <section className="final-cta-section">
      <div className="wrap"><Reveal><div className="final-cta-card"><div className="cta-orbit" aria-hidden="true"><span /><span /><span /></div><div className="cta-content"><p className="eyebrow">Take the next review seriously</p><h2>Make space to learn from your trades.</h2><p>Give every setup a clear record and every review a place to start.</p><Link className="button button-primary button-large" href="/signup">Start journaling free <ArrowUpRight size={17} /></Link></div><MoveUpRight className="cta-decoration" size={136} strokeWidth={0.65} aria-hidden="true" /></div></Reveal></div>
    </section>
  );
}
