"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BadgeCheck, BarChart3, BookOpenCheck, CalendarDays, Save, WalletCards } from "lucide-react";
import { updateProfileNameAction } from "@/app/app/profile/actions";

type ProfileStats = { totalTrades: number; closedTrades: number; winRate: number | null; accounts: number; setups: number; topSymbol: string | null };

export function ProfileManager({ name, email, memberSince, stats }: { name: string; email: string; memberSince: string; stats: ProfileStats }) {
  const [draftName, setDraftName] = useState(name);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      const result = await updateProfileNameAction({ name: draftName });
      setMessage(result.message ?? "");
    } catch {
      setMessage("Profile could not be updated. Try again.");
    } finally {
      setPending(false);
    }
  }

  return <div className="app-page phase5-page">
    <div className="app-page-heading"><div><p className="eyebrow">YOUR JOURNAL</p><h1>Profile</h1><p>Manage the name shown in your workspace and review your journal activity.</p></div></div>
    <div className="profile-layout">
      <section className="journal-panel profile-details-panel">
        <div className="journal-panel-heading"><div><p className="eyebrow">PERSONAL DETAILS</p><h2>Profile information</h2></div><BadgeCheck size={17} /></div>
        <form className="profile-info-form" onSubmit={(event) => void saveProfile(event)}><label className="form-field"><span>Name</span><input value={draftName} maxLength={80} autoComplete="name" onChange={(event) => { setDraftName(event.target.value); setMessage(""); }} /></label>
        <label className="form-field"><span>Email address</span><input value={email || "No email on file"} readOnly aria-readonly="true" /></label>
        <div className="profile-member-since"><CalendarDays size={15} /><span>Member since <b>{memberSince}</b></span></div>
        {message ? <p className={message === "Profile updated." ? "form-success" : "form-alert"} role="status">{message}</p> : null}
        <div className="phase5-actions"><button className="button button-primary" type="submit" disabled={pending}><Save size={14} /> {pending ? "Saving..." : "Save profile"}</button><Link className="text-link" href="/app/settings">Profile preferences <ArrowRight size={14} /></Link></div></form>
      </section>
      <section className="journal-panel profile-stats-panel">
        <div className="journal-panel-heading"><div><p className="eyebrow">JOURNAL ACTIVITY</p><h2>Your stats</h2></div><BarChart3 size={17} /></div>
        <div className="profile-stat-grid">
          <Stat label="Trades logged" value={stats.totalTrades.toLocaleString()} note="Across all accounts" />
          <Stat label="Closed trades" value={stats.closedTrades.toLocaleString()} note="With an exit time" />
          <Stat label="Win rate" value={stats.winRate === null ? "--" : `${stats.winRate.toFixed(1)}%`} note="Closed trades with recorded P&L" />
          <Stat label="Playbook setups" value={stats.setups.toLocaleString()} note="Active and archived" />
        </div>
        <div className="profile-activity-footer"><WalletCards size={15} /><span>{stats.accounts} account{stats.accounts === 1 ? "" : "s"}{stats.topSymbol ? <> <i>·</i> Most logged: <b>{stats.topSymbol}</b></> : null}</span><BookOpenCheck size={15} /></div>
        <p className="profile-currency-note">No combined profit total is shown here because accounts can use different currencies.</p>
      </section>
    </div>
  </div>;
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return <article className="profile-stat-card"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>;
}
