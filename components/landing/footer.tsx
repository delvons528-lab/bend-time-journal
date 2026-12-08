import Link from "next/link";
import { ArrowUpRight, Github, Linkedin, MoveUpRight } from "lucide-react";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-main">
          <div className="footer-brand-block"><Link className="brand" href="/" aria-label="Bend Time Journal home"><span className="brand-mark" aria-hidden="true"><span /></span><span>Bend Time <b>Journal</b></span></Link><p>A quieter way to log, review, and learn from your trading.</p><div className="footer-socials" aria-label="Social channels coming soon"><span aria-label="LinkedIn placeholder"><Linkedin size={16} /></span><span aria-label="GitHub placeholder"><Github size={16} /></span><span aria-label="Social channel placeholder"><MoveUpRight size={16} /></span></div></div>
          <div className="footer-links-column"><h3>Product</h3><a href="#features">Features</a><a href="#analytics">Analytics</a><a href="#playbook">Playbook</a><Link href="/signup">Get started <ArrowUpRight size={12} /></Link></div>
          <div className="footer-links-column"><h3>Resources</h3><a href="#how-it-works">How it works</a><a href="#faq">FAQ</a></div>
          <div className="footer-links-column"><h3>Legal</h3><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div>
        </div>
        <div className="footer-bottom"><span>© 2026 Bend Time Journal</span><p>Trading forex involves significant risk. Bend Time Journal is a journaling and analytics tool and does not provide financial advice.</p><a className="back-top" href="#top" aria-label="Back to top">Back to top <ArrowUpRight size={13} /></a></div>
      </div>
    </footer>
  );
}
