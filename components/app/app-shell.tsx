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
import type { AccountOption, AppUser } from "@/types";

const primaryLinks = [
  { href: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/trades", label: "Trades", icon: ListChecks },
  { href: "/app/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/app/playbook", label: "Playbook", icon: BookOpenCheck },
  { href: "/app/accounts", label: "Accounts", icon: WalletCards },
  { href: "/app/import", label: "Import", icon: FileUp },
];

const bottomLinks = [
  { href: "/app/settings", label: "Settings", icon: Settings2 },
  { href: "/app/help", label: "Help", icon: CircleHelp },
];

const dateRanges = [
  ["today", "Today"],
  ["week", "This week"],
  ["month", "This month"],
  ["30d", "Last 30 days"],
  ["year", "This year"],
  ["all", "All time"],
  ["custom", "Custom range"],
];

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "T";
}

export function AppShell({ user, accounts, children }: { user: AppUser; accounts: AccountOption[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const query = searchParams.toString();
  const selectedAccount = searchParams.get("account") ?? user.defaultAccountId ?? "all";
  const selectedRange = searchParams.get("range") ?? "month";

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
    <aside className={sidebarClass} aria-label="Application navigation">
      <div className="app-sidebar-head">
        <Link className="app-brand" href={withQuery("/app/dashboard")} onClick={() => setMobileOpen(false)} aria-label="Bend Time Journal dashboard">
          <span className="brand-mark" aria-hidden="true"><span /></span><span className="app-brand-text">Bend Time <b>Journal</b></span>
        </Link>
        <button className="sidebar-collapse" type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}</button>
        <button className="sidebar-mobile-close" type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={18} /></button>
      </div>
      <p className="sidebar-group-label">JOURNAL</p>
      <nav className="sidebar-nav" aria-label="Journal">
        {primaryLinks.map((item) => {
          const active = item.href === "/app/dashboard" ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
          return <Link key={item.href} href={withQuery(item.href)} title={collapsed ? item.label : undefined} className={"sidebar-link" + (active ? " active" : "")} aria-current={active ? "page" : undefined} onClick={() => setMobileOpen(false)}><item.icon size={17} /><span>{item.label}</span></Link>;
        })}
      </nav>
      <div className="sidebar-spacer" />
      <nav className="sidebar-nav sidebar-bottom-nav" aria-label="More options">
        {bottomLinks.map((item) => <Link key={item.href} href={withQuery(item.href)} title={collapsed ? item.label : undefined} className={"sidebar-link" + (pathname === item.href ? " active" : "")} aria-current={pathname === item.href ? "page" : undefined} onClick={() => setMobileOpen(false)}><item.icon size={17} /><span>{item.label}</span></Link>)}
      </nav>
      <div className="sidebar-user-card"><span className="avatar avatar-small">{initials(user.name)}</span><span className="sidebar-user-copy"><b>{user.name}</b><small>{user.email}</small></span></div>
    </aside>

    <div className="app-main">
      <header className="app-topbar">
        <div className="app-topbar-left">
          <button type="button" className="app-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={18} /></button>
          <label className="topbar-select-wrap"><span className="sr-only">Selected trading account</span><WalletCards size={15} /><select value={selectedAccount} onChange={(event) => updateQuery("account", event.target.value)} aria-label="Select trading account"><option value="all">All accounts</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select><ChevronDown size={13} /></label>
          <label className="topbar-select-wrap date-range-select"><span className="sr-only">Date range</span><select value={selectedRange} onChange={(event) => selectRange(event.target.value)} aria-label="Select date range">{dateRanges.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><ChevronDown size={13} /></label>
          {selectedRange === "custom" ? <div className="custom-date-fields"><label><span className="sr-only">From date</span><input type="date" value={searchParams.get("from") ?? ""} onChange={(event) => updateQuery("from", event.target.value)} /></label><span>to</span><label><span className="sr-only">To date</span><input type="date" value={searchParams.get("to") ?? ""} onChange={(event) => updateQuery("to", event.target.value)} /></label></div> : null}
        </div>
        <div className="app-topbar-actions">
          <ThemeToggle />
          <Link className="button button-primary topbar-new-trade" href={withQuery("/app/trades/new")}><Plus size={15} /><span>New trade</span></Link>
          <details className="user-menu">
            <summary aria-label="Open user menu"><span className="avatar">{initials(user.name)}</span><ChevronDown size={13} /></summary>
            <div className="user-menu-popover"><div className="user-menu-identity"><span className="avatar">{initials(user.name)}</span><div><b>{user.name}</b><small>{user.email}</small></div></div><Link href={withQuery("/app/profile")}>Profile</Link><Link href={withQuery("/app/settings")}>Settings</Link><form action={logoutAction}><button type="submit"><LogOut size={14} /> Log out</button></form></div>
          </details>
        </div>
      </header>
      <main className="app-content">{children}</main>
      <Link className="app-floating-new-trade" href={withQuery("/app/trades/new")} aria-label="Create new trade"><Plus size={22} /></Link>
    </div>
  </div>;
}
