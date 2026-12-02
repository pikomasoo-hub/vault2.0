import React from "react";

// Minimal, safe renderer: builds React elements only (no raw HTML ever). Supports #/##/###, lists, **bold**, *italic*, [text](url).
const safeHref = (u: string) => (/^(https?:\/\/|mailto:|\/(?!\/))/.test(u) ? u : "#");

function inline(text: string, key: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0, i = 0, m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith("**")) out.push(<strong key={`${key}${i++}`}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith("*")) out.push(<em key={`${key}${i++}`}>{t.slice(1, -1)}</em>);
    else { const [, label, url] = /\[([^\]]+)\]\(([^)\s]+)\)/.exec(t)!; out.push(<a key={`${key}${i++}`} href={safeHref(url)} className="underline" rel="noopener noreferrer">{label}</a>); }
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source }: { source: string }) {
  const blocks = source.replace(/\r/g, "").split(/\n{2,}/);
  return (
    <div className="space-y-4 leading-relaxed">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (/^#{1,3} /.test(b)) {
          const lvl = b.match(/^#+/)![0].length, txt = b.replace(/^#+\s*/, "");
          return lvl === 1 ? <h2 key={i} className="text-2xl font-semibold">{txt}</h2> : <h3 key={i} className="pt-2 text-xl font-semibold">{txt}</h3>;
        }
        if (lines.every((l) => /^[-*] /.test(l))) return <ul key={i} className="list-disc space-y-1 pl-6">{lines.map((l, j) => <li key={j}>{inline(l.slice(2), `${i}-${j}`)}</li>)}</ul>;
        // a block may start with a heading line followed by text
        if (/^#{1,3} /.test(lines[0])) return <React.Fragment key={i}><h3 className="pt-2 text-xl font-semibold">{lines[0].replace(/^#+\s*/, "")}</h3><p>{inline(lines.slice(1).join(" "), String(i))}</p></React.Fragment>;
        return <p key={i}>{inline(lines.join(" "), String(i))}</p>;
      })}
    </div>
  );
}
