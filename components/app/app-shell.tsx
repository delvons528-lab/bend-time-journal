"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpenCheck,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  FileUp,
  MoreHorizontal,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings2,
  WalletCards,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { logoutAction } from "@/app/app/actions";
import { CommandPalette } from "@/components/app/command-palette";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { AccountStatusOption, AppUser } from "@/types";

const primaryGroups = [
  { label: "Journal", links: [
    { href: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/app/trades", label: "Trades", icon: ListChecks },
    { href: "/app/calendar", label: "Calendar", icon: CalendarDays },
  ] },
  { label: "Analysis", links: [
    { href: "/app/analytics", label: "Analytics", icon: BarChart3 },
    { href: "/app/playbook", label: "Playbook", icon: BookOpenCheck },
  ] },
  { label: "Workspace", links: [
    { href: "/app/accounts", label: "Accounts", icon: WalletCards },
    { href: "/app/import", label: "Import", icon: FileUp },
  ] },
];

const bottomLinks = [
  { href: "/app/settings", label: "Settings", icon: Settings2 },
  { href: "/app/help", label: "Help", icon: CircleHelp },
];

const rangeSegments = [
  { value: "today", label: "Today" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
] as const;

const extraDateRanges = [
  ["30d", "Last 30 days"],
  ["year", "This year"],
  ["all", "All time"],
  ["custom", "Custom range"],
] as const;

const rangeLabels: Record<string, string> = {
  today: "Today", week: "This week", month: "This month", "30d": "Last 30 days", year: "This year", all: "All time", custom: "Custom range",
};

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "T";
}

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${Math.round(value).toLocaleString("en-US")}`;
  }
}

function riskTone(progress: number | null) {
  if (progress === null) return "neutral";
  if (progress >= 90) return "danger";
  if (progress >= 70) return "caution";
  return "safe";
}

export function AppShell({ user, accounts, children }: { user: AppUser; accounts: AccountStatusOption[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const query = searchParams.toString();
  const selectedAccount = searchParams.get("account") ?? user.defaultAccountId ?? "all";
  const selectedRange = searchParams.get("range") ?? "month";
  const activeAccount = accounts.find((account) => account.id === selectedAccount);
  const activeDrawdown = activeAccount?.maxDrawdownProgress ?? null;
  const accountTone = riskTone(activeDrawdown);
  const accountStatus = activeDrawdown === null ? "No limit" : activeDrawdown >= 90 ? "At limit" : activeDrawdown >= 70 ? "Approaching limit" : "Within limits";
  const drawdownWidth = activeDrawdown === null ? 0 : Math.max(0, Math.min(100, activeDrawdown));
  const selectedRangeIsExtra = extraDateRanges.some(([value]) => value === selectedRange);
  const moreTabActive = !["/app/dashboard", "/app/analytics"].includes(pathname)
    && !(pathname === "/app/trades" || (pathname.startsWith("/app/trades/") && !pathname.startsWith("/app/trades/new")))
    && !pathname.startsWith("/app/trades/new");

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    let changed = false;
    if (!params.has("account")) {
      params.set("account", user.defaultAccountId ?? "all");
      changed = true;
    }
    if (!params.has("range")) {
      params.set("range", "month");
      changed = true;
    }
    if (changed) router.replace(pathname + "?" + params.toString(), { scroll: false });
  }, [pathname, router, searchParams, user.defaultAccountId]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName))) return;
      if (document.querySelector('[role="dialog"]')) return;
      const destination = event.key.toLowerCase() === "n" ? "/app/trades/new" : event.key === "?" ? "/app/help" : null;
      if (!destination) return;
      event.preventDefault();
      const currentQuery = searchParams.toString();
      router.push(currentQuery ? `${destination}?${currentQuery}` : destination);
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [router, searchParams]);

  function withQuery(href: string) {
    return query ? href + "?" + query : href;
  }

  function updateQuery(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    const suffix = params.toString();
    router.push(suffix ? pathname + "?" + suffix : pathname, { scroll: false });
  }

  function selectRange(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("range", value);
    if (value !== "custom") {
      params.delete("from");
      params.delete("to");
    }
    router.push(pathname + "?" + params.toString(), { scroll: false });
  }

  const sidebarClass = "app-sidebar" + (collapsed ? " is-collapsed" : "") + (mobileOpen ? " is-mobile-open" : "");

  return <div className={"app-frame" + (collapsed ? " has-collapsed-sidebar" : "")}>
    {mobileOpen ? <button className="app-sidebar-scrim" type="button" aria-label="Close navigation menu" onClick={() => setMobileOpen(false)} /> : null}
    <aside id="app-sidebar" className={sidebarClass} aria-label="Application navigation">
      <div className="app-sidebar-head">
        <Link className="app-brand" href={withQuery("/app/dashboard")} onClick={() => setMobileOpen(false)} aria-label="Bend Time Journal dashboard">
          <span className="brand-mark" aria-hidden="true"><span /></span><span className="app-brand-text">Bend Time <b>Journal</b></span>
        </Link>
        <button className="sidebar-collapse" type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}</button>
        <button className="sidebar-mobile-close" type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={18} /></button>
      </div>
      {primaryGroups.map((group) => <section className="sidebar-nav-group" key={group.label}>
        <p className="sidebar-group-label">{group.label}</p>
        <nav className="sidebar-nav" aria-label={group.label}>
          {group.links.map((item) => {
            const active = item.href === "/app/dashboard" ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
            return <Link key={item.href} href={withQuery(item.href)} title={collapsed ? item.label : undefined} className={"sidebar-link" + (active ? " active" : "")} aria-current={active ? "page" : undefined} onClick={() => setMobileOpen(false)}><item.icon size={17} /><span>{item.label}</span></Link>;
          })}
        </nav>
      </section>)}
      <div className="sidebar-spacer" />
      <p className="sidebar-group-label sidebar-support-label">Support</p>
      <nav className="sidebar-nav sidebar-bottom-nav" aria-label="Support">
        {bottomLinks.map((item) => <Link key={item.href} href={withQuery(item.href)} title={collapsed ? item.label : undefined} className={"sidebar-link" + (pathname === item.href ? " active" : "")} aria-current={pathname === item.href ? "page" : undefined} onClick={() => setMobileOpen(false)}><item.icon size={17} /><span>{item.label}</span></Link>)}
      </nav>
      <section className="sidebar-account-card" aria-label="Selected account status">
        <div className="sidebar-account-card-heading"><span>ACCOUNT STATUS</span><i className={`account-status-dot ${accountTone}`} title={accountStatus} /></div>
        <b className="sidebar-account-name">{activeAccount?.name ?? "All accounts"}</b>
        {activeAccount ? <>
          <strong className="sidebar-account-balance">{money(activeAccount.currentBalance, activeAccount.currency)}</strong>
          <div className={`sidebar-drawdown-track ${accountTone}`} role="progressbar" aria-label="Maximum drawdown used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={activeDrawdown === null ? 0 : Math.min(100, Math.round(activeDrawdown))}><span style={{ width: `${drawdownWidth}%` }} /></div>
          <small className="sidebar-account-meta">{activeDrawdown === null ? "Drawdown limit not set" : `${Math.round(activeDrawdown)}% of max drawdown used`}</small>
        </> : <>
          <strong className="sidebar-account-balance">{accounts.length} active {accounts.length === 1 ? "account" : "accounts"}</strong>
          <small className="sidebar-account-meta">Select one account to review balance and risk.</small>
        </>}
      </section>
      <div className="sidebar-user-card"><span className="avatar avatar-small">{initials(user.name)}</span><span className="sidebar-user-copy"><b>{user.name}</b><small>{user.email}</small></span></div>
    </aside>

    <div className="app-main">
      <header className="app-topbar">
        <div className="app-topbar-left">
          <button type="button" className="app-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={18} /></button>
          <label className="topbar-select-wrap topbar-account-switcher"><span className="sr-only">Selected trading account</span><WalletCards size={15} /><select value={selectedAccount} onChange={(event) => updateQuery("account", event.target.value)} aria-label="Select trading account"><option value="all">All accounts</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select>{activeAccount ? <><span className={`account-status-dot ${accountTone}`} aria-label={accountStatus} /><span className="topbar-account-balance">{money(activeAccount.currentBalance, activeAccount.currency)}</span></> : null}<ChevronDown size={13} /></label>
          <div className="topbar-date-control">
            <SegmentedControl label="Date range presets" options={rangeSegments} value={selectedRange as (typeof rangeSegments)[number]["value"]} onChange={selectRange} className="topbar-range-segments" />
            <details className={"topbar-range-more" + (selectedRangeIsExtra ? " is-selected" : "")}>
              <summary aria-label={`More date ranges. Current range: ${rangeLabels[selectedRange] ?? "This month"}`} title={rangeLabels[selectedRange] ?? "This month"}>{selectedRangeIsExtra ? rangeLabels[selectedRange] : "More"}<ChevronDown size={12} /></summary>
              <div role="group" aria-label="More date ranges">{extraDateRanges.map(([value, label]) => <button type="button" key={value} aria-current={selectedRange === value ? "true" : undefined} onClick={(event) => { selectRange(value); event.currentTarget.closest("details")?.removeAttribute("open"); }}>{label}</button>)}</div>
            </details>
          </div>
          {selectedRange === "custom" ? <div className="custom-date-fields"><label><span className="sr-only">From date</span><input type="date" value={searchParams.get("from") ?? ""} onChange={(event) => updateQuery("from", event.target.value)} /></label><span>to</span><label><span className="sr-only">To date</span><input type="date" value={searchParams.get("to") ?? ""} onChange={(event) => updateQuery("to", event.target.value)} /></label></div> : null}
        </div>
        <div className="app-topbar-actions">
          <CommandPalette />
          <ThemeToggle />
          <Link className="button button-primary topbar-new-trade" href={withQuery("/app/trades/new")} title="New trade (N)" aria-keyshortcuts="N"><Plus size={15} /><span>New trade</span></Link>
          <details className="user-menu">
            <summary aria-label="Open user menu"><span className="avatar">{initials(user.name)}</span><ChevronDown size={13} /></summary>
            <div className="user-menu-popover"><div className="user-menu-identity"><span className="avatar">{initials(user.name)}</span><div><b>{user.name}</b><small>{user.email}</small></div></div><Link href={withQuery("/app/profile")}>Profile</Link><Link href={withQuery("/app/settings")}>Settings</Link><form action={logoutAction}><button type="submit"><LogOut size={14} /> Log out</button></form></div>
          </details>
        </div>
      </header>
      <main className="app-content">{children}</main>
      <Link className="app-floating-new-trade" href={withQuery("/app/trades/new")} aria-label="Create new trade"><Plus size={22} /></Link>
      <nav className="mobile-tab-bar" aria-label="Primary navigation">
        <Link href={withQuery("/app/dashboard")} aria-current={pathname === "/app/dashboard" ? "page" : undefined} className={pathname === "/app/dashboard" ? "active" : ""}><LayoutDashboard size={18} /><span>Dashboard</span></Link>
        <Link href={withQuery("/app/trades")} aria-current={pathname.startsWith("/app/trades") && !pathname.startsWith("/app/trades/new") ? "page" : undefined} className={pathname.startsWith("/app/trades") && !pathname.startsWith("/app/trades/new") ? "active" : ""}><ListChecks size={18} /><span>Trades</span></Link>
        <Link href={withQuery("/app/trades/new")} className="mobile-tab-new" aria-label="Create a new trade"><span><Plus size={19} /></span><small>New</small></Link>
        <Link href={withQuery("/app/analytics")} aria-current={pathname === "/app/analytics" ? "page" : undefined} className={pathname === "/app/analytics" ? "active" : ""}><BarChart3 size={18} /><span>Analytics</span></Link>
        <button type="button" className={mobileOpen || moreTabActive ? "active" : ""} aria-controls="app-sidebar" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><MoreHorizontal size={18} /><span>More</span></button>
      </nav>
    </div>
  </div>;
}
