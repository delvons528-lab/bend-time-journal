import Link from "next/link";
import { ArrowDown, ArrowUpRight, Check, FileUp, Layers3 } from "lucide-react";
import { DashboardPreview } from "@/components/landing/dashboard-preview";
import { Reveal } from "@/components/landing/reveal";

export function Hero() {
  return (
    <section className="hero-section">
      <div className="hero-glow" aria-hidden="true" />
      <div className="hero-layout wrap">
        <Reveal className="hero-copy">
          <div className="hero-kicker"><span className="live-dot" /> A clearer view of your trading</div>
          <h1>The forex journal that turns every trade into a <em>lesson.</em></h1>
          <p className="hero-subtitle">Log the trade. Measure the risk. Review the decisions behind the result, so your next session starts with better context.</p>
          <div className="hero-actions">
            <Link className="button button-primary button-large" href="/signup">Start journaling free <ArrowUpRight size={17} /></Link>
            <a className="button button-secondary button-large" href="#analytics">See the dashboard <ArrowDown size={15} /></a>
          </div>
          <div className="trust-line"><span><Layers3 size={14} /> Multi-account</span><i /> <span><FileUp size={14} /> CSV broker import</span><i /> <span><Check size={14} /> Light & dark mode</span></div>
        </Reveal>
        <Reveal className="hero-product" delay={0.1}>
          <div className="preview-glow" aria-hidden="true" />
          <DashboardPreview />
          <div className="preview-caption"><span className="caption-dot" /> Static product preview <span>·</span> Sample account data</div>
        </Reveal>
      </div>
      <div className="hero-bottom wrap"><span>Built for traders who believe the review is part of the trade.</span><span className="hero-bottom-line" /></div>
    </section>
  );
}
