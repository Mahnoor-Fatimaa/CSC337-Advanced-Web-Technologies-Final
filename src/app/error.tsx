'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="py-12" role="alert">
      <h1 className="text-3xl font-bold">This page could not be loaded</h1>
      <p className="mt-3 text-muted">The clinic service may be unavailable. Wait a moment and try again.</p>
      <button type="button" className="button mt-6" onClick={reset}>Try again</button>
    </div>
  );
}
