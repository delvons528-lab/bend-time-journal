"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Activity, BarChart3, BookOpenCheck, CalendarDays, CircleHelp, FileUp, LayoutDashboard, ListChecks, Plus, Search, Settings2, UserRound, WalletCards, X } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";

const commands = [
  { href: "/app/dashboard", label: "Dashboard", detail: "Review your performance", icon: LayoutDashboard },
  { href: "/app/trades", label: "Trades", detail: "Search and review trade records", icon: ListChecks },
  { href: "/app/calendar", label: "Calendar", detail: "Browse daily results", icon: CalendarDays },
  { href: "/app/analytics", label: "Analytics", detail: "Explore your trading patterns", icon: BarChart3 },
  { href: "/app/playbook", label: "Playbook", detail: "Review setup rules", icon: BookOpenCheck },
  { href: "/app/accounts", label: "Accounts", detail: "Manage balances and risk rules", icon: WalletCards },
  { href: "/app/import", label: "Import trades", detail: "Bring in broker statements", icon: FileUp },
  { href: "/app/profile", label: "Profile", detail: "Manage your journal profile", icon: UserRound },
  { href: "/app/settings", label: "Settings", detail: "Change workspace preferences", icon: Settings2 },
  { href: "/app/help", label: "Help", detail: "Read guides and shortcuts", icon: CircleHelp },
  { href: "/app/trades/new", label: "New trade", detail: "Log a trade", icon: Plus, shortcut: "N" },
];

export function CommandPalette() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const normalized = query.trim().toLowerCase();
  const filteredCommands = useMemo(() => commands.filter((command) =>
    `${command.label} ${command.detail}`.toLowerCase().includes(normalized),
  ), [normalized]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
        setQuery("");
      } else if (event.key === "Escape" && open) {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  function close() {
    setOpen(false);
    setQuery("");
  }

  function navigate(href: string) {
    const params = new URLSearchParams(searchParams.toString());
    const suffix = params.toString();
    router.push(suffix ? `${href}?${suffix}` : href);
    close();
  }

  function searchTrades(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value.trim()) params.set("q", value.trim());
    else params.delete("q");
    const suffix = params.toString();
    router.push(suffix ? `/app/trades?${suffix}` : "/app/trades");
    close();
  }

  return <>
    <button className="command-trigger" type="button" aria-label="Search pages and trades" onClick={() => { setOpen(true); setQuery(""); }}>
      <Search size={15} /><span>Search pages and trades</span><Kbd>Ctrl/⌘ K</Kbd>
    </button>
    {open ? <div className="command-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <section className="command-palette" role="dialog" aria-modal="true" aria-labelledby="command-palette-title" aria-describedby="command-palette-hint">
        <h2 id="command-palette-title" className="sr-only">Search pages and trades</h2>
        <div className="command-search-row">
          <Search size={17} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || !query.trim()) return;
              event.preventDefault();
              const exactPage = commands.find((command) => command.label.toLowerCase() === normalized);
              if (exactPage) navigate(exactPage.href);
              else searchTrades(query);
            }}
            placeholder="Jump to a page or search trades…"
            autoComplete="off"
            aria-label="Search pages or trades"
          />
          <button className="command-close" type="button" onClick={close} aria-label="Close command palette"><X size={15} /></button>
        </div>
        <p className="command-results-label">{normalized ? "MATCHING PAGES" : "QUICK ACTIONS"}</p>
        <div className="command-results">
          {normalized ? <button type="button" className="command-result command-search-result" onClick={() => searchTrades(query)}>
            <span className="command-result-icon"><Activity size={15} /></span>
            <span><b>Search trades for “{query.trim()}”</b><small>Match symbols or notes</small></span>
            <Kbd>Enter</Kbd>
          </button> : null}
          {filteredCommands.map((command) => <button type="button" className="command-result" key={command.href} onClick={() => navigate(command.href)}>
            <span className="command-result-icon"><command.icon size={15} /></span>
            <span><b>{command.label}</b><small>{command.detail}</small></span>
            {command.shortcut ? <Kbd>{command.shortcut}</Kbd> : null}
          </button>)}
          {!filteredCommands.length && !normalized ? <p className="command-no-results">No pages match that search.</p> : null}
        </div>
        <footer className="command-palette-footer" id="command-palette-hint">
          <span><Kbd>↵</Kbd> open or search</span><span><Kbd>Esc</Kbd> close</span>
        </footer>
      </section>
    </div> : null}
  </>;
}
