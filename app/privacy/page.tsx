import Link from "next/link";

export default function PrivacyPlaceholder() {
  return <main className="placeholder-page"><Link className="brand" href="/"><span className="brand-mark" aria-hidden="true"><span /></span><span>Bend Time <b>Journal</b></span></Link><div className="placeholder-card"><p className="eyebrow">Privacy</p><h1>Privacy details are on the way.</h1><p>This marketing preview does not collect trade or account data. Product privacy details will be published before sign-up is available.</p><Link className="button button-primary" href="/">Back to the overview</Link></div></main>;
}
