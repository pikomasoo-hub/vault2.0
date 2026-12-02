import Link from "next/link";
export default function NotFound() {
  return <div className="py-32 text-center"><h1 className="text-4xl font-semibold">Page not found</h1><p className="mt-3 text-muted">That page doesn't exist.</p><Link href="/" className="mt-6 inline-block underline">Go home</Link></div>;
}
