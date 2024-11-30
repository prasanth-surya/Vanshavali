// A small client for the Wikidata query service. Rows come back as plain
// string maps; entity URIs are shortened to their Q-id.

export const ENDPOINT = "https://query.wikidata.org/sparql";
const USER_AGENT = "india-history-data/0.1 (one-off pull)";

type Binding = Record<string, { type: string; value: string }>;

export async function sparql(query: string, fetchFn: typeof fetch = fetch): Promise<Record<string, string>[]> {
  const res = await fetchFn(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/sparql-results+json",
      "User-Agent": USER_AGENT,
    },
    body: new URLSearchParams({ query }).toString(),
  });
  if (!res.ok) throw new Error(`wikidata: HTTP ${res.status}`);
  const body = (await res.json()) as { results: { bindings: Binding[] } };
  return body.results.bindings.map((b) => {
    const row: Record<string, string> = {};
    for (const [k, v] of Object.entries(b)) row[k] = v.type === "uri" ? v.value.replace(/^http:\/\/www\.wikidata\.org\/entity\//, "") : v.value;
    return row;
  });
}
