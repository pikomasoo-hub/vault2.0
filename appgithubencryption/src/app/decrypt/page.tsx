import type { Metadata } from "next";
import { CryptoTool } from "@/components/CryptoTool";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Decrypt a file" };

export default async function Page() {
  const { pricing } = await getSettings();
  return (
    <>
      <h1 className="pt-10 text-3xl font-semibold tracking-tight">Decrypt a file</h1>
      <p className="mt-2 text-muted">Drop a .yvlt file and enter its password. Everything happens in your browser.</p>
      <CryptoTool mode="decrypt" symbol={pricing?.symbol ?? "₦"} price={pricing?.lifetime_price ?? 999} />
    </>
  );
}
