import type { Metadata } from "next";
import { CryptoTool } from "@/components/CryptoTool";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Encrypt a file" };

export default async function Page() {
  const { pricing } = await getSettings();
  return (
    <>
      <h1 className="pt-10 text-3xl font-semibold tracking-tight">Encrypt a file</h1>
      <p className="mt-2 text-muted">Your file is encrypted inside your browser. It never leaves your device unencrypted.</p>
      <CryptoTool mode="encrypt" symbol={pricing?.symbol ?? "₦"} price={pricing?.lifetime_price ?? 999} />
    </>
  );
}
