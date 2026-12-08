import Link from "next/link";
import { ArrowLeft, CircleHelp, Construction } from "lucide-react";

const sections: Record<string, { label: string; phase: string; description: string }> = {
  trades: { label: "Trades", phase: "Phase 2", description: "Trade logging, calculations, search, and case studies are next." },
  calendar: { label: "Calendar", phase: "Phase 3", description: "The monthly P&L calendar will summarize closed trades here." },
  analytics: { label: "Analytics", phase: "Phase 3", description: "Performance breakdowns will be built from your own journal data." },
  playbook: { label: "Playbook", phase: "Phase 4", description: "Setup cards and interactive entry checklists will live here." },
  accounts: { label: "Accounts", phase: "Phase 4", description: "Account editing, balances, and risk rule details will be added here." },
  import: { label: "Import", phase: "Phase 4", description: "CSV mapping, preview, import history, and undo will be added here." },
  settings: { label: "Settings", phase: "Phase 5", description: "Preferences, appearance, tags, security, and data controls will be added here." },
  help: { label: "Help", phase: "Phase 5", description: "Metric guides, import instructions, and keyboard shortcuts will be added here." },
  profile: { label: "Profile", phase: "Phase 5", description: "Your profile details and personal statistics will be added here." },
};

export default async function AppSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const item = sections[section] ?? { label: "Workspace", phase: "Coming soon", description: "This workspace section is not available yet." };
  return <div className="app-page">
    <div className="app-page-heading"><div><p className="eyebrow">{item.phase.toUpperCase()}</p><h1>{item.label}</h1><p>{item.description}</p></div></div>
    <section className="app-coming-card"><span className="coming-icon"><Construction size={20} /></span><h2>This section is being prepared.</h2><p>Continue with your workspace setup and check back as the next phase is added.</p><div><Link className="button button-secondary" href="/app/dashboard"><ArrowLeft size={14} /> Back to dashboard</Link><Link className="text-link" href="/app/help">What can I do now? <CircleHelp size={15} /></Link></div></section>
  </div>;
}
