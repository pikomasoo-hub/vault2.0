"use client";
import { useState } from "react";

export function FaqEditor({ initial }: { initial: { q: string; a: string }[] }) {
  const [items, setItems] = useState(initial.length ? initial : [{ q: "", a: "" }]);
  const set = (i: number, k: "q" | "a", v: string) => setItems(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div className="space-y-4">
      <input type="hidden" name="body" value={JSON.stringify(items.filter((x) => x.q.trim() && x.a.trim()))} />
      {items.map((it, i) => (
        <div key={i} className="space-y-2 rounded-ui border border-line p-3">
          <input value={it.q} onChange={(e) => set(i, "q", e.target.value)} placeholder="Question" className="h-11 w-full rounded-ui border border-line bg-surface px-3" />
          <textarea value={it.a} onChange={(e) => set(i, "a", e.target.value)} placeholder="Answer" rows={3} className="w-full rounded-ui border border-line bg-surface px-3 py-2" />
          <button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} className="text-sm text-red-500 underline">Remove</button>
        </div>
      ))}
      <button type="button" onClick={() => setItems([...items, { q: "", a: "" }])} className="h-10 rounded-ui border border-line px-4 text-sm">Add question</button>
    </div>
  );
}
