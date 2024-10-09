import type { Reference, Source } from "@/lib/graph/types";

const repo = process.env.NEXT_PUBLIC_REPO_URL ?? "";

// SourceList is where a record's facts come from, and the way to tell
// us when one is wrong.
export function SourceList({ sources, references, subject, id }: { sources: Source[]; references: Record<string, Reference>; subject: string; id: string }) {
  const seen = new Set<string>();
  const items = sources.filter((s) => {
    const key = `${s.ref}|${s.url ?? s.id ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const issue = repo
    ? `${repo.replace(/\/$/, "")}/issues/new?${new URLSearchParams({ title: `Mistake: ${subject} (${id})`, body: `Record: ${id}\n\nWhat is wrong, and where can we check it?\n\n` })}`
    : null;
  return (
    <section className="mt-10 border-t border-border pt-5 text-sm">
      <h2 className="text-xs font-semibold tracking-wide text-muted uppercase">Sources</h2>
      <ul className="mt-2 space-y-1">
        {items.map((s, i) => {
          const r = references[s.ref];
          const href = s.url ?? (s.id ? `https://www.wikidata.org/wiki/${s.id}` : r?.url);
          const label = r ? [r.title, r.author, r.year].filter(Boolean).join(", ") : s.ref;
          return (
            <li key={i}>
              {href ? (
                <a href={href} target="_blank" rel="noreferrer" className="underline decoration-muted/40 underline-offset-4 hover:decoration-fg">
                  {label}
                </a>
              ) : (
                label
              )}
              {s.page && <span className="text-muted">, p. {s.page}</span>}
              {s.note && <span className="text-muted"> ({s.note})</span>}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-muted">
        Put together from open data and reference books, not by historians.{" "}
        {issue ? (
          <a href={issue} target="_blank" rel="noreferrer" className="text-fg underline decoration-muted/40 underline-offset-4 hover:decoration-fg">
            Report a mistake
          </a>
        ) : (
          <span className="text-fg">Report a mistake</span>
        )}
        .
      </p>
    </section>
  );
}
