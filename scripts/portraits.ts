// Pulls each person's portrait from Wikidata (P18) and Wikimedia Commons:
// a 320px thumbnail into public/portraits/ and the credit into
// data/portraits.json. Run once; re-run to pick up new people.
import fs from "node:fs";
import path from "node:path";
import { sparql } from "../src/lib/wikidata/sparql";

const USER_AGENT = "india-history-data/0.1 (one-off pull)";
const OUT_DIR = "public/portraits";
const OUT_JSON = "data/portraits.json";
// Hand notes per id: what kind of picture it is, its caption, a chosen
// Commons file instead of Wikidata's, or skip when Wikidata's picture is
// not really them (a generic figure, a map).
const NOTES_JSON = "data/portrait-notes.json";

type Portrait = { file: string; title: string; page: string; license: string; artist?: string; kind?: string; caption?: string };
type Note = { kind?: string; caption?: string; title?: string; skip?: boolean };
type Person = { id: string; type: string; wikidata?: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Commons answers 429 when asked too quickly: wait and try again, up to four times.
async function fetchPatient(url: string | URL): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (res.status !== 429 || attempt === 3) return res;
    await sleep(15000 * (attempt + 1));
  }
}
const strip = (html: string) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

async function main() {
  const people: Person[] = [];
  for (const dir of fs.readdirSync("data", { withFileTypes: true })) {
    if (!dir.isDirectory() || dir.name === "staging") continue;
    for (const name of ["people.json", "events.json"]) {
      const file = path.join("data", dir.name, name);
      if (fs.existsSync(file)) people.push(...(JSON.parse(fs.readFileSync(file, "utf8")) as Person[]));
    }
  }
  const notes: Record<string, Note> = fs.existsSync(NOTES_JSON) ? JSON.parse(fs.readFileSync(NOTES_JSON, "utf8")) : {};
  // People are pulled by default; events only when a note asks for them,
  // because Wikidata's picture for a battle is often a painting of
  // something else entirely.
  const wanted = people.filter((p) => p.wikidata && !notes[p.id]?.skip && (p.id.startsWith("person:") || notes[p.id]));
  const byQid = new Map(wanted.map((p) => [p.wikidata!, p.id]));
  const qids = [...byQid.keys()];
  console.log(`${qids.length} people with a Wikidata id`);

  const images = new Map<string, string>();
  for (let i = 0; i < qids.length; i += 60) {
    const rows = await sparql(`SELECT ?item ?image WHERE { VALUES ?item { ${qids.slice(i, i + 60).map((q) => `wd:${q}`).join(" ")} } ?item wdt:P18 ?image }`);
    for (const r of rows) if (!images.has(r.item)) images.set(r.item, r.image);
    await sleep(300);
  }
  // Hand-picked files replace or add to what Wikidata gives.
  for (const [id, n] of Object.entries(notes)) {
    if (!n.title || n.skip) continue;
    const p = people.find((x) => x.id === id);
    const key = p?.wikidata ?? `pick:${id}`;
    byQid.set(key, id);
    images.set(key, `http://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(n.title.replace(/^File:/, ""))}`);
  }
  console.log(`${images.size} have a picture`);

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const existing: Record<string, Portrait> = fs.existsSync(OUT_JSON) ? JSON.parse(fs.readFileSync(OUT_JSON, "utf8")) : {};
  const out: Record<string, Portrait> = {};
  for (const [qid, imageUrl] of images) {
    const id = byQid.get(qid)!;
    const slug = id.slice(id.indexOf(":") + 1);
    const title = "File:" + decodeURIComponent(imageUrl.slice(imageUrl.lastIndexOf("/") + 1));
    if (existing[id]?.title === title && fs.existsSync(path.join("public", existing[id].file))) {
      out[id] = existing[id];
      continue;
    }
    const api = new URL("https://commons.wikimedia.org/w/api.php");
    api.search = new URLSearchParams({ action: "query", titles: title, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "320", format: "json" }).toString();
    const res = await fetchPatient(api);
    if (!res.ok) {
      console.warn(`skip ${id}: commons HTTP ${res.status}`);
      continue;
    }
    const body = (await res.json()) as { query: { pages: Record<string, { imageinfo?: { thumburl: string; descriptionurl: string; extmetadata: Record<string, { value: string }> }[] }> } };
    const info = Object.values(body.query.pages)[0]?.imageinfo?.[0];
    if (!info) {
      console.warn(`skip ${id}: no image info for ${title}`);
      continue;
    }
    const ext = (info.thumburl.match(/\.(jpe?g|png|gif|webp)(?:$|\?)/i)?.[1] ?? "jpg").toLowerCase().replace("jpeg", "jpg");
    const file = `/portraits/${slug}.${ext}`;
    const img = await fetchPatient(info.thumburl);
    if (!img.ok) {
      console.warn(`skip ${id}: thumb HTTP ${img.status}`);
      continue;
    }
    fs.writeFileSync(path.join("public", file), Buffer.from(await img.arrayBuffer()));
    const meta = info.extmetadata;
    const artist = meta.Artist?.value ? strip(meta.Artist.value) : undefined;
    out[id] = { file, title, page: info.descriptionurl, license: meta.LicenseShortName?.value ?? "unknown", ...(artist ? { artist } : {}) };
    console.log(`${id} ← ${title} (${out[id].license})`);
    await sleep(2000);
  }
  // Kinds and captions from the notes, on new and kept entries alike.
  for (const [id, n] of Object.entries(notes)) {
    if (!out[id]) continue;
    if (n.kind) out[id].kind = n.kind;
    if (n.caption) out[id].caption = n.caption;
  }
  const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(OUT_JSON, JSON.stringify(sorted, null, 2) + "\n");
  // Files no entry points at any more are removed.
  const used = new Set(Object.values(sorted).map((p) => path.basename(p.file)));
  for (const f of fs.readdirSync(OUT_DIR)) if (!used.has(f)) fs.unlinkSync(path.join(OUT_DIR, f));
  console.log(`wrote ${Object.keys(sorted).length} portraits to ${OUT_JSON}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
