import type { Metadata } from "next";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/format";
import { markAllRead, markRead } from "../actions";
export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function Notifications() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: notes } = await sb.from("notifications").select("id,type,title,body,created_at,read_at").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(100);
  const unread = notes?.filter((n) => !n.read_at).length ?? 0;
  return (
    <div className="max-w-3xl">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div><h1 className="text-3xl font-semibold tracking-tight">Notifications</h1><p className="mt-1 text-muted">{unread > 0 ? `${unread} unread` : "You are all caught up."}</p></div>
        {unread > 0 && <form action={markAllRead}><button className="btn-outline h-10 px-4">Mark all read</button></form>}
      </div>
      {!notes?.length ? <p className="rounded-ui border border-dashed border-line p-8 text-center text-muted">No notifications yet.</p> : (
        <ul className="divide-y divide-line rounded-ui border border-line bg-surface">
          {notes.map((n) => (
            <li key={n.id} className="flex items-start justify-between gap-4 p-4">
              <div>
                <p className={n.read_at ? "text-muted" : "font-medium"}>{n.title}</p>
                {n.body && <p className="mt-0.5 text-sm text-muted">{n.body}</p>}
                <p className="mt-1 text-xs text-muted">{fmtDateTime(n.created_at)}</p>
              </div>
              {!n.read_at && (
                <form action={markRead}><input type="hidden" name="id" value={n.id} /><button className="text-xs underline">Mark read</button></form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
