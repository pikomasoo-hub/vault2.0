"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <div className="py-32 text-center"><h1 className="text-3xl font-semibold">Something went wrong</h1><p className="mt-3 text-muted">Please try again.</p><button onClick={reset} className="mt-6 h-11 rounded-ui bg-brand px-6 text-bg">Retry</button></div>;
}
