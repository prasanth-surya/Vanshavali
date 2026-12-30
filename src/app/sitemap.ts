import type { MetadataRoute } from "next";
import { getGraph } from "@/lib/graph";
import { regions } from "@/lib/regions";
import { allOf, idToSlug } from "@/lib/graph/queries";
import type { Event, Person } from "@/lib/graph/types";

export const dynamic = "force-static";

const site = "https://prasanth-surya.github.io/Vanshavali";

// Every page of the site, for search engines: the four views and each person and war.
export default function sitemap(): MetadataRoute.Sitemap {
  const g = getGraph();
  const pages: MetadataRoute.Sitemap = ["", "/wars/", "/compare/", "/quiz/", "/map/", "/states/", "/text/", "/changes/"].map((p) => ({ url: `${site}${p}`, changeFrequency: "weekly", priority: p === "" ? 1 : 0.8 }));
  for (const p of allOf<Person>(g, "person")) pages.push({ url: `${site}/p/${idToSlug(p.id)}/`, changeFrequency: "monthly", priority: 0.6 });
  for (const r of regions) pages.push({ url: `${site}/s/${r.id}/`, changeFrequency: "monthly", priority: 0.6 });
  for (const e of allOf<Event>(g, "event")) pages.push({ url: `${site}/e/${idToSlug(e.id)}/`, changeFrequency: "monthly", priority: 0.5 });
  return pages;
}
