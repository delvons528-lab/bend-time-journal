import Link from "next/link";

export default function TermsPlaceholder() {
  return <main className="placeholder-page"><Link className="brand" href="/"><span className="brand-mark" aria-hidden="true"><span /></span><span>Bend Time <b>Journal</b></span></Link><div className="placeholder-card"><p className="eyebrow">Terms</p><h1>Terms will be published soon.</h1><p>Bend Time Journal is currently shown as a static product preview. Terms for the journal service will be available before it launches.</p><Link className="button button-primary" href="/">Back to the overview</Link></div></main>;
}
