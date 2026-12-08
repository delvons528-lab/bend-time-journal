"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

const links = [
  ["Features", "#features"],
  ["Analytics", "#analytics"],
  ["Playbook", "#playbook"],
  ["How it works", "#how-it-works"],
  ["FAQ", "#faq"],
];

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="site-header" id="top">
      <nav className="nav-shell wrap" aria-label="Main navigation">
        <Link className="brand" href="/" aria-label="Bend Time Journal home">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span>Bend Time <b>Journal</b></span>
        </Link>
        <div className="desktop-nav">
          {links.map(([label, href]) => <a key={label} href={href}>{label}</a>)}
        </div>
        <div className="nav-actions">
          <ThemeToggle />
          <Link className="nav-login" href="/login">Log in</Link>
          <Link className="button button-primary button-small nav-cta" href="/signup">Start journaling <span aria-hidden="true">↗</span></Link>
          <button className="mobile-menu-button" type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>
      {menuOpen ? <div className="mobile-menu wrap">
        {links.map(([label, href]) => <a key={label} href={href} onClick={() => setMenuOpen(false)}>{label}</a>)}
        <div className="mobile-menu-bottom"><Link href="/login" onClick={() => setMenuOpen(false)}>Log in</Link><Link className="button button-primary" href="/signup" onClick={() => setMenuOpen(false)}>Start journaling <span aria-hidden="true">↗</span></Link></div>
      </div> : null}
    </header>
  );
}
