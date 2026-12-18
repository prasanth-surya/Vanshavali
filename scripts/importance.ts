// Pulls the fame signals behind the "Famous only" switch into
// data/importance.json: how many Wikipedia languages write about each
// person (Wikidata sitelinks), how often their English page is read
// (median monthly views), Pantheon's Historical Popularity Index, and how
// often today's NCERT school books name them. Run once; re-run to pick up
// new people (people already pulled are kept unless --force).
//
//   PANTHEON_CSV=…/person_2025.csv NCERT_DIR=…/ncert pnpm tsx scripts/importance.ts
//
// Pantheon data: CC BY-SA 4.0, pantheon.world (Yu et al.). Wikidata and
// the Wikimedia pageviews API are CC0.
import fs from "node:fs";
import path from "node:path";
import { loadGraph } from "../src/lib/graph/load";
import type { Person } from "../src/lib/graph/types";

const USER_AGENT = "india-history-data/0.1 (one-off pull)";
const OUT = "data/importance.json";
const VIEWS_FROM = "20240101";
const VIEWS_TO = "20251231";

export type Signal = { qid?: string; title?: string; sitelinks?: number; views?: number; hpi?: number; ncert?: { books: string[]; mentions: number } };
type File = { meta: { pulled: string; views: string; pantheon: string; ncert: string }; people: Record<string, Signal> };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function get(url: string): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } });
    if (res.status !== 429 || attempt === 3) return res;
    await sleep(20000 * (attempt + 1));
  }
}
const chunks = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2);
};
// A tiny CSV reader: quoted fields may hold commas and doubled quotes.
function* csvRows(text: string): Generator<string[]> {
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field.replace(/\r$/, "")); yield row; row = []; field = ""; }
    else field += c;
  }
  if (field || row.length) { row.push(field); yield row; }
}

async function main() {
  const force = process.argv.includes("--force");
  const g = loadGraph("data");
  const people = [...g.nodes.values()].filter((n): n is Person => n.type === "person");
  const prev: File | undefined = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : undefined;
  const out: Record<string, Signal> = {};
  for (const p of people) {
    const old = (!force && prev?.people[p.id]) || undefined;
    const qid = p.wikidata ?? p.sources.find((s) => s.ref === "wikidata" && s.id)?.id;
    const url = p.sources.map((s) => s.url ?? "").find((u) => /en\.wikipedia\.org\/wiki\//.test(u));
    const title = url ? decodeURIComponent(url.replace(/^.*\/wiki\//, "").replace(/#.*$/, "")).replace(/_/g, " ") : undefined;
    out[p.id] = { ...(old || {}), qid: qid ?? old?.qid, title: title ?? old?.title };
  }

  // 1. Wikidata: sitelink counts (and the English title) in batches of 50.
  const byQid = people.filter((p) => out[p.id].qid && out[p.id].sitelinks === undefined);
  for (const batch of chunks(byQid, 50)) {
    const ids = batch.map((p) => out[p.id].qid!).join("|");
    const res = await get(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids}&props=sitelinks&format=json`);
    const json = (await res.json()) as { entities?: Record<string, { sitelinks?: Record<string, { title: string }> }> };
    for (const p of batch) {
      const e = json.entities?.[out[p.id].qid!];
      const links = e?.sitelinks ?? {};
      out[p.id].sitelinks = Object.keys(links).filter((k) => k.endsWith("wiki") && !["commonswiki", "specieswiki", "metawiki", "wikidatawiki"].includes(k)).length;
      out[p.id].title ??= links.enwiki?.title;
    }
    process.stderr.write(`sitelinks by id: ${batch.length}\n`);
    await sleep(1500);
  }
  const byTitle = people.filter((p) => !out[p.id].qid && out[p.id].title && out[p.id].sitelinks === undefined);
  for (const batch of chunks(byTitle, 50)) {
    const titles = batch.map((p) => encodeURIComponent(out[p.id].title!)).join("|");
    const res = await get(`https://www.wikidata.org/w/api.php?action=wbgetentities&sites=enwiki&titles=${titles}&props=sitelinks&format=json`);
    const json = (await res.json()) as { entities?: Record<string, { id?: string; missing?: string; sitelinks?: Record<string, { title: string }> }> };
    for (const e of Object.values(json.entities ?? {})) {
      if (!e.id || e.missing !== undefined) continue;
      const enTitle = e.sitelinks?.enwiki?.title;
      const p = batch.find((x) => out[x.id].title === enTitle || out[x.id].title?.toLowerCase() === enTitle?.toLowerCase());
      if (!p) continue;
      out[p.id].qid = e.id;
      out[p.id].sitelinks = Object.keys(e.sitelinks ?? {}).filter((k) => k.endsWith("wiki") && !["commonswiki", "specieswiki", "metawiki", "wikidatawiki"].includes(k)).length;
    }
    process.stderr.write(`sitelinks by title: ${batch.length}\n`);
    await sleep(1500);
  }

  // 2. Pageviews: median monthly views of the English page, one call each,
  //    well under the 200 a minute the API allows.
  let n = 0;
  for (const p of people) {
    const s = out[p.id];
    if (!s.title || s.views !== undefined) continue;
    const t = encodeURIComponent(s.title.replace(/ /g, "_"));
    const res = await get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${t}/monthly/${VIEWS_FROM}/${VIEWS_TO}`);
    if (res.ok) {
      const json = (await res.json()) as { items?: { views: number }[] };
      s.views = median((json.items ?? []).map((i) => i.views));
    } else s.views = 0;
    if (++n % 50 === 0) process.stderr.write(`views: ${n}\n`);
    await sleep(350);
  }

  // 3. Pantheon: HPI by Wikidata id (never by birth country: Akbar is "Pakistan" there).
  const pantheon = process.env.PANTHEON_CSV;
  if (pantheon && fs.existsSync(pantheon)) {
    const want = new Map(people.filter((p) => out[p.id].qid).map((p) => [out[p.id].qid!, p.id]));
    const rows = csvRows(fs.readFileSync(pantheon, "utf8"));
    const head = rows.next().value as string[];
    const iq = head.indexOf("wd_id");
    const ih = head.indexOf("hpi");
    let hits = 0;
    for (const r of rows) {
      const id = want.get(r[iq]);
      if (!id) continue;
      out[id].hpi = Number(r[ih]);
      hits++;
    }
    process.stderr.write(`pantheon: ${hits} people found\n`);
  }

  // 4. NCERT: mentions by name in the extracted chapter texts. A book is
  //    the five-letter code of its PDFs (gees1 = class 7 part 1).
  const ncertDir = process.env.NCERT_DIR;
  if (ncertDir && fs.existsSync(ncertDir)) {
    const texts = fs
      .readdirSync(ncertDir)
      .filter((f) => f.endsWith(".txt"))
      .map((f) => ({ book: f.slice(0, 5), text: fs.readFileSync(path.join(ncertDir, f), "utf8") }))
      .filter((t) => t.text.length > 500);
    const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const p of people) {
      const names = [p.name, ...(p.otherNames ?? [])].map((x) => x.replace(/\s*\(.*\)\s*/g, "").trim()).filter((x) => x.length >= 4);
      if (!names.length) continue;
      const re = new RegExp(`(^|[^A-Za-z])(${names.map(escape).join("|")})(?![A-Za-z])`, "gi");
      const books = new Set<string>();
      let mentions = 0;
      for (const t of texts) {
        const k = (t.text.match(re) ?? []).length;
        if (k) { books.add(t.book); mentions += k; }
      }
      out[p.id].ncert = { books: [...books].sort(), mentions };
    }
    process.stderr.write(`ncert: ${texts.length} chapter texts\n`);
  }

  const file: File = {
    meta: { pulled: new Date().toISOString().slice(0, 10), views: `median monthly, en.wikipedia, ${VIEWS_FROM}–${VIEWS_TO}`, pantheon: "Pantheon 2025 (pantheon.world), CC BY-SA 4.0", ncert: "name mentions in NCERT chapter PDFs (classes 6–8 new series, 7–8 old series, 10, 12)" },
    people: out,
  };
  fs.writeFileSync(OUT, JSON.stringify(file, null, 1) + "\n");
  const withViews = Object.values(out).filter((s) => s.views).length;
  process.stderr.write(`done: ${people.length} people, ${Object.values(out).filter((s) => s.sitelinks !== undefined).length} with sitelinks, ${withViews} with views, ${Object.values(out).filter((s) => s.hpi !== undefined).length} with HPI\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
