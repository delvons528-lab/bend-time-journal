import Link from "next/link";
import { ArrowLeft, CircleHelp, Construction } from "lucide-react";

const sections: Record<string, { label: string; phase: string; description: string }> = {
  trades: { label: "Trades", phase: "Phase 2", description: "Trade logging, calculations, search, and case studies are next." },
  calendar: { label: "Calendar", phase: "Phase 3", description: "The monthly P&L calendar will summarize closed trades here." },
  analytics: { label: "Analytics", phase: "Phase 3", description: "Performance breakdowns will be built from your own journal data." },
  playbook: { label: "Playbook", phase: "Phase 4", description: "Manage setups and the entry criteria used in your journal." },
  accounts: { label: "Accounts", phase: "Phase 4", description: "Manage trading accounts, balances, and risk rules." },
  import: { label: "Import", phase: "Phase 4", description: "Map, preview, import, and undo broker CSV trade records." },
  settings: { label: "Settings", phase: "Phase 5", description: "Set reporting preferences, manage tags, update sign-in security, and export journal data." },
  help: { label: "Help", phase: "Phase 5", description: "Read metric guides, CSV import instructions, and keyboard shortcuts." },
  profile: { label: "Profile", phase: "Phase 5", description: "Update your profile details and review your journal activity." },
};

export default async function AppSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const item = sections[section] ?? { label: "Workspace", phase: "Coming soon", description: "This workspace section is not available yet." };
  return <div className="app-page">
    <div className="app-page-heading"><div><p className="eyebrow">{item.phase.toUpperCase()}</p><h1>{item.label}</h1><p>{item.description}</p></div></div>
    <section className="app-coming-card"><span className="coming-icon"><Construction size={20} /></span><h2>This section is being prepared.</h2><p>Continue with your workspace setup and check back as the next phase is added.</p><div><Link className="button button-secondary" href="/app/dashboard"><ArrowLeft size={14} /> Back to dashboard</Link><Link className="text-link" href="/app/help">What can I do now? <CircleHelp size={15} /></Link></div></section>
  </div>;
}
