import Link from "next/link";
import { requireUser } from "@/lib/auth";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <div className="py-10">
      <nav aria-label="Dashboard" className="mb-8 flex gap-5 overflow-x-auto border-b border-line pb-3 text-sm">
        <Link href="/dashboard">Overview</Link><Link href="/dashboard/files">Files</Link><Link href="/dashboard/payments">Payments</Link>
      </nav>
      {children}
    </div>
  );
}
