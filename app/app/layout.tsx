import { Suspense } from "react";
import { AppShell } from "@/components/app/app-shell";
import { getAppShellData } from "@/lib/dal";

export default async function ApplicationLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { user, accounts } = await getAppShellData();
  return <Suspense fallback={<div className="app-shell-loading" aria-label="Loading workspace"><span /><span /><span /></div>}><AppShell user={user} accounts={accounts}>{children}</AppShell></Suspense>;
}
