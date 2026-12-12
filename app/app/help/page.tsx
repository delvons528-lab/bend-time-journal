import Link from "next/link";
import { ArrowRight, BookOpenCheck, CircleHelp, FileUp, Keyboard, Lightbulb, Scale, ShieldCheck } from "lucide-react";

export default function HelpPage() {
  return <div className="app-page phase5-page help-page">
    <div className="app-page-heading"><div><p className="eyebrow">GUIDES AND SHORTCUTS</p><h1>Help</h1><p>Learn how the journal calculates results, imports trades, and organizes your reviews.</p></div></div>
    <div className="help-layout">
      <nav className="journal-panel help-nav" aria-label="Help sections">
        <p className="eyebrow">ON THIS PAGE</p>
        <a href="#metrics">Metrics guide</a><a href="#dates">Dates and filters</a><a href="#imports">CSV imports</a><a href="#shortcuts">Keyboard shortcuts</a><a href="#account">Account and security</a>
      </nav>
      <div className="help-content">
        <section className="journal-panel help-section" id="metrics">
          <div className="journal-panel-heading"><div><p className="eyebrow">UNDERSTAND YOUR RESULTS</p><h2>Metric guide</h2></div><Scale size={17} /></div>
          <dl className="help-glossary">
            <div><dt>Net P&amp;L</dt><dd>Gross P&amp;L minus fees. If you import net P&amp;L only, the importer derives gross P&amp;L from net P&amp;L and fees.</dd></div>
            <div><dt>R-multiple</dt><dd>Net P&amp;L divided by initial risk. A result of 2R means the net result is twice the recorded risk.</dd></div>
            <div><dt>Win rate</dt><dd>Winning closed trades divided by closed trades with a recorded P&amp;L. Open trades are not included.</dd></div>
            <div><dt>Profit factor</dt><dd>Positive P&amp;L divided by the absolute value of negative P&amp;L. Gross values are used when available; otherwise net values are used.</dd></div>
            <div><dt>Expectancy</dt><dd>Average net P&amp;L per closed trade with a recorded result.</dd></div>
            <div><dt>Drawdown</dt><dd>The decline from a previous equity peak, starting from the account&apos;s configured balance.</dd></div>
            <div><dt>Planned R:R</dt><dd>Planned reward distance from entry to target divided by planned risk distance from entry to stop.</dd></div>
            <div><dt>Plan compliance</dt><dd>Share of selected trades marked as following the plan.</dd></div>
          </dl>
        </section>

        <section className="journal-panel help-section" id="dates">
          <div className="journal-panel-heading"><div><p className="eyebrow">REPORTING</p><h2>Dates, accounts, and currencies</h2></div><Lightbulb size={17} /></div>
          <ul className="help-bullet-list">
            <li>Closed trades are grouped by exit time. Open trades are grouped by entry time.</li>
            <li>Date ranges use the timezone in Settings. Changing it updates the day and month shown in reports.</li>
            <li>Dashboard and analytics filters follow the selected account and date range in the top bar.</li>
            <li>All-account money totals are combined only when the selected accounts use the same currency.</li>
            <li>Session, setup, symbol, and emotion breakdowns use the values saved on each trade.</li>
          </ul>
        </section>

        <section className="journal-panel help-section" id="imports">
          <div className="journal-panel-heading"><div><p className="eyebrow">BRING IN TRADE HISTORY</p><h2>CSV imports</h2></div><FileUp size={17} /></div>
          <ol className="help-bullet-list">
            <li>Choose an active account and upload a CSV file under 2 MB.</li>
            <li>Match Symbol, Direction, Entry date/time, Entry price, and Lot size. Choose a default session and risk for missing values.</li>
            <li>Review the preview. Long/Buy and Short/Sell are treated the same. Dates without a time zone use your profile timezone.</li>
            <li>Invalid rows are skipped. Strategy names are added to your Playbook when needed; emotions must match your saved tags.</li>
            <li>Matching duplicate rows are skipped. Save the column mapping by broker, and undo a completed batch from Import history.</li>
          </ol>
          <div className="help-actions"><Link className="button button-primary" href="/app/import"><FileUp size={14} /> Open CSV import</Link><Link className="text-link" href="/app/trades">Review trade log <ArrowRight size={14} /></Link></div>
        </section>

        <section className="journal-panel help-section" id="shortcuts">
          <div className="journal-panel-heading"><div><p className="eyebrow">FASTER NAVIGATION</p><h2>Keyboard shortcuts</h2></div><Keyboard size={17} /></div>
          <div className="help-shortcut-list"><div><kbd>N</kbd><span>Open the new trade form.</span></div><div><kbd>?</kbd><span>Open this Help page.</span></div></div>
          <p className="settings-helper">Shortcuts are paused while you type in a field or while a dialog is open.</p>
        </section>

        <section className="journal-panel help-section" id="account">
          <div className="journal-panel-heading"><div><p className="eyebrow">YOUR ACCOUNT</p><h2>Profile and security</h2></div><ShieldCheck size={17} /></div>
          <p>Change your display name in Profile. Settings controls timezone, reporting currency, risk defaults, theme, tags, and your sign-in password.</p>
          <div className="help-actions"><Link className="text-link" href="/app/profile">Open profile <ArrowRight size={14} /></Link><Link className="text-link" href="/app/settings">Open settings <ArrowRight size={14} /></Link><Link className="text-link" href="/app/playbook">Open Playbook <BookOpenCheck size={14} /></Link><Link className="text-link" href="/app/accounts">Manage accounts <ArrowRight size={14} /></Link></div>
        </section>
      </div>
    </div>
    <p className="help-footer-note"><CircleHelp size={13} /> Need another guide? Start with the <Link href="/app/trades/new">new trade form</Link> or the <Link href="/app/dashboard">dashboard</Link>.</p>
  </div>;
}
