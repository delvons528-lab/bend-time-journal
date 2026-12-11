import { Suspense } from "react";
import { AppShell } from "@/components/app/app-shell";
import { getAccountsOverview } from "@/lib/accounts/data";
import { getCurrentUser } from "@/lib/dal";
import type { AccountStatusOption } from "@/types";

export default async function ApplicationLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [user, accountRows] = await Promise.all([getCurrentUser(), getAccountsOverview()]);
  const accounts: AccountStatusOption[] = accountRows.filter((account) => !account.isArchived).map((account) => ({
    id: account.id,
    name: account.name,
    type: account.type,
    currency: account.currency,
    startingBalance: account.startingBalance,
    currentBalance: account.stats.currentBalance,
    maxDrawdown: account.stats.maxDrawdown,
    maxDrawdownLimit: account.maxDrawdownLimit,
    maxDrawdownProgress: account.stats.maxDrawdownProgress,
  }));
  return <Suspense fallback={<div className="app-shell-loading" aria-label="Loading workspace"><span /><span /><span /></div>}><AppShell user={user} accounts={accounts}>{children}</AppShell></Suspense>;
}
