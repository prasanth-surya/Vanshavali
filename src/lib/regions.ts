import chapterRegions from "../../data/chapter-regions.json";
import placeRegions from "../../data/place-regions.json";
import { REGIONS, type Region } from "./map/regions";

// Today's states and neighbouring countries as a way into the history:
// each place sits in one (worked out from its coordinates), each house
// ruled over a few (listed by hand in data/chapter-regions.json).
export type { Region };
export const regions: Region[] = REGIONS;
export const regionById = new Map(regions.map((r) => [r.id, r]));
export const regionOfPlace = (placeId: string): Region | undefined => regionById.get((placeRegions as Record<string, string>)[placeId] ?? "");
export const regionsOfChapter = (chapterId: string): Region[] => ((chapterRegions as Record<string, string[]>)[chapterId] ?? []).map((id) => regionById.get(id)).filter((r): r is Region => !!r);
export const chaptersInRegion = (regionId: string): string[] =>
  Object.entries(chapterRegions as Record<string, string[]>)
    .filter(([, ids]) => ids.includes(regionId))
    .map(([id]) => id);
// The name with its country when that is needed: "Punjab (Pakistan)".
export const fullName = (r: Region) => (r.country !== "India" && r.kind !== "country" ? `${r.name} (${r.country})` : r.name);
// "in what is now Tamil Nadu", or "in what is now Pakistan's Punjab".
export const nowIn = (r: Region) => (r.country === "India" ? `what is now ${r.name}` : r.kind === "country" ? `what is now ${r.name}` : `what is now ${r.country}'s ${r.name}`);
