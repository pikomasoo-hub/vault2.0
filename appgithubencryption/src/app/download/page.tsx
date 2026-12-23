import type { Metadata } from "next";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtBytes, fmtDate } from "@/lib/format";

export const metadata: Metadata = { title: "Android app" };
export const dynamic = "force-dynamic";

export default async function DownloadPage() {
  const { data } = await supabaseServer().from("app_releases")
    .select("version,notes,download_url,size_bytes,created_at")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  const buildUrl = "https://github.com/pikomasoo-hub/vault2.0/actions/workflows/android-apk.yml";
  return (
    <div className="mx-auto max-w-3xl py-14">
      <p className="eyebrow">Android app</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight">YungAdz Vault for Android</h1>
      <p className="mt-4 max-w-xl text-muted">Encrypt, decrypt, store and share files from your phone. The app is a secure shell around the YungAdz Vault web app, so every encryption still happens on your device.</p>
      <div className="card mt-8 p-6">
        {data ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Version {data.version}</h2>
              <span className="badge border-accent/40 bg-accent/10 text-accent">APK available</span>
            </div>
            {data.notes && <p className="mt-2 whitespace-pre-line text-sm text-muted">{data.notes}</p>}
            <p className="mt-3 text-xs text-muted">{data.size_bytes ? `${fmtBytes(data.size_bytes)} · ` : ""}Published {fmtDate(data.created_at)}</p>
            <a href={data.download_url} rel="noopener noreferrer" className="btn-primary mt-5 h-12 px-6" download>Download APK</a>
            <p className="mt-3 break-all text-xs text-muted">Direct link: <a href={data.download_url} className="link">{data.download_url}</a></p>
            <p className="mt-2 text-xs text-muted">Android may ask you to allow installs from this source. The file is a debug-signed build for testing. Check the link is from our official release page before installing.</p>
          </>
        ) : (
          <>
            <h2 className="text-lg font-semibold">APK build not published yet</h2>
            <p className="mt-2 text-sm text-muted">The Android package is built in the cloud by GitHub Actions. No APK has been published to the download page yet, so there is no download button until the first build succeeds and the owner adds its link in the admin dashboard.</p>
            <a href={buildUrl} target="_blank" rel="noopener noreferrer" className="btn-outline mt-5">View the cloud build on GitHub</a>
          </>
        )}
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="card p-5"><h3 className="font-medium">What you get</h3><ul className="mt-3 space-y-2 text-sm text-muted"><li>✓ Full encrypt and decrypt tools</li><li>✓ Premium file library and sharing</li><li>✓ Notifications and support tickets</li><li>✓ Always up to date with the web app</li></ul></div>
        <div className="card p-5"><h3 className="font-medium">Build it yourself</h3><p className="mt-3 text-sm text-muted">The repository includes a Capacitor Android wrapper and a GitHub Actions workflow. Run the workflow to produce a fresh APK artifact.</p></div>
      </div>
      <p className="mt-8 text-sm text-muted">Prefer the browser? <Link href="/encrypt" className="link">Encrypt a file on the web</Link>.</p>
    </div>
  );
}
