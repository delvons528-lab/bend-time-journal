import { ArrowUpRight, Check, Star } from "lucide-react";
import { Reveal } from "@/components/landing/reveal";

function CandleChart({ after = false }: { after?: boolean }) {
  const candles = after
    ? [
        [11, 38, 24, 33, 43], [23, 43, 28, 31, 39], [35, 36, 21, 29, 40], [47, 32, 18, 21, 35],
        [59, 28, 15, 19, 32], [71, 26, 10, 15, 29], [83, 20, 8, 13, 24], [95, 16, 4, 9, 19],
      ]
    : [
        [11, 30, 14, 19, 36], [23, 36, 20, 30, 42], [35, 40, 23, 28, 37], [47, 34, 19, 24, 41],
        [59, 33, 16, 21, 35], [71, 28, 12, 17, 30], [83, 22, 9, 14, 26], [95, 19, 7, 12, 22],
      ];
  return (
    <svg viewBox="0 0 110 56" role="img" aria-label={after ? "Illustrative EURUSD chart after exit" : "Illustrative EURUSD chart before entry"}>
      {[12, 26, 40, 54].map((y) => <line key={y} x1="0" y1={y} x2="110" y2={y} className="candle-grid" />)}
      <line x1="2" y1={after ? "19" : "30"} x2="108" y2={after ? "19" : "30"} className="candle-level" />
      {candles.map(([x, top, bottom, open, close], i) => {
        const up = close < open;
        const y = Math.min(open, close);
        const height = Math.max(Math.abs(close - open), 2);
        return <g key={x}>
          <line x1={x} y1={top} x2={x} y2={bottom} className="candle-wick" />
          <rect x={x - 2.3} y={y} width="4.6" height={height} rx=".7" className={up ? "candle-up" : "candle-down"} />
          {after && i === 4 ? <circle cx={x} cy={top - 3} r="2.1" className="candle-entry-dot" /> : null}
        </g>;
      })}
    </svg>
  );
}

export function CaseStudy() {
  return (
    <section className="section-pad case-section">
      <div className="wrap case-layout">
        <Reveal className="case-copy">
          <p className="eyebrow">A trade, revisited</p>
          <h2>Keep the reasoning beside the result.</h2>
          <p className="case-lede">A useful review brings your plan, execution, and emotion into the same frame. Give each trade enough context to learn from it later.</p>
          <ul className="case-benefits">
            <li><Check size={15} /> Compare your original thesis with what price did</li>
            <li><Check size={15} /> Track execution and emotion without losing the chart context</li>
            <li><Check size={15} /> Turn useful observations into playbook rules</li>
          </ul>
          <a className="text-link" href="#playbook">Explore the playbook <ArrowUpRight size={15} /></a>
        </Reveal>
        <Reveal className="case-detail-wrap" delay={0.08}>
          <article className="case-detail-card">
            <div className="case-detail-head"><div><span className="dash-overline">TRADE DETAIL <i>·</i> BTJ-024</span><h3>EURUSD <span className="direction-pill">Long</span></h3></div><span className="case-result">+2.4R <small>TP hit</small></span></div>
            <div className="trade-meta"><span>London session</span><i /> <span>Jun 12, 2026</span><i /> <span>Breakout retest</span></div>
            <div className="chart-pair">
              <div className="mini-chart-card"><div className="mini-chart-head"><span>Before entry</span><span>08:42</span></div><CandleChart /></div>
              <div className="mini-chart-card"><div className="mini-chart-head"><span>After exit</span><span>10:16</span></div><CandleChart after /></div>
            </div>
            <div className="case-note-grid">
              <div><span className="dash-overline">TRADE THESIS</span><p>Price reclaimed the London range high after a clean retest. Planned invalidation sat below the sweep.</p></div>
              <div><span className="dash-overline">AFTER THE TRADE</span><p>Held to target as planned. Entry patience made the setup easier to manage.</p></div>
            </div>
            <div className="case-emotion-row"><div><span className="case-label">BEFORE</span><span className="emotion-chip">Calm</span><span className="case-label">AFTER</span><span className="emotion-chip">Focused</span></div><div className="rating"><span className="case-label">EXECUTION</span><span aria-label="4 out of 5 stars"><Star /><Star /><Star /><Star /><Star className="star-empty" /></span><b>4/5</b></div></div>
          </article>
          <p className="preview-caption case-caption"><span className="caption-dot" /> Illustrative trade detail <span>·</span> No real account data</p>
        </Reveal>
      </div>
    </section>
  );
}
