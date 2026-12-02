export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null;
  return error
    ? <p role="alert" className="mb-5 rounded-ui border border-red-500/40 bg-red-500/10 p-3 text-sm">{error}</p>
    : <p role="status" className="mb-5 rounded-ui border border-line bg-accent/10 p-3 text-sm">{ok}</p>;
}
