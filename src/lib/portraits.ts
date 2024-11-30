// Portraits pulled from Wikimedia Commons by scripts/portraits.ts: the
// thumbnail under public/portraits/ and the credit that goes with it.
import data from "../../data/portraits.json";

// kind says what the picture is, so a coin or a modern statue is never
// passed off as a portrait; caption is the words for it.
export type PortraitKind = "portrait" | "painting" | "photo" | "coin" | "sculpture" | "statue" | "site" | "artefact" | "map";
export type Portrait = { file: string; title: string; page: string; license: string; artist?: string; kind?: PortraitKind; caption?: string };
export const kindCaption: Record<PortraitKind, string> = {
  portrait: "A portrait from their lifetime",
  painting: "A painting made later",
  photo: "A photograph",
  coin: "A coin from their time",
  sculpture: "A carving from their time",
  statue: "A modern statue",
  site: "The place today",
  artefact: "The object itself",
  map: "A map",
};

export const portraits = data as Record<string, Portrait>;
export const portraitOf = (id: string): Portrait | undefined => portraits[id];
