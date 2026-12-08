import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <Link className="brand auth-brand" href="/" aria-label="Bend Time Journal home">
        <span className="brand-mark" aria-hidden="true"><span /></span>
        <span>Bend Time <b>Journal</b></span>
      </Link>
      {children}
      <p className="auth-legal-note">A focused space for trade review and risk awareness.</p>
    </main>
  );
}
