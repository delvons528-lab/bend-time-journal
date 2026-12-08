"use client";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="app-error-page" role="alert"><p className="eyebrow">WORKSPACE ERROR</p><h1>We couldn&apos;t load this page.</h1><p>Your data is still protected. Try loading the page again.</p><button className="button button-primary" type="button" onClick={() => reset()}>Try again</button></main>;
}
