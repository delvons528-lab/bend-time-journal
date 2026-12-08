"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("btj-theme");
      if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
    } catch {
      document.documentElement.dataset.theme = "dark";
    }
  }, []);

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem("btj-theme", next);
    } catch {
      // Theme still changes for this page view when storage is unavailable.
    }
  }

  return <button className="theme-toggle" type="button" onClick={toggleTheme} aria-label="Toggle color theme" title="Toggle color theme"><Sun className="theme-icon-sun" size={16} /><Moon className="theme-icon-moon" size={16} /></button>;
}
