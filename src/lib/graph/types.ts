// The shape of the history graph: nodes and edges, every fact dated and
// sourced. Trees and timelines are views over this, never its storage.

export type Precision = "day" | "month" | "year" | "decade" | "century";
export type Certainty = "attested" | "estimated" | "disputed" | "legendary";

// A historical date. value is YYYY, YYYY-MM or YYYY-MM-DD and must match
// precision; a year-only fact is never written as 1 January.
// calendar says which calendar the value is written in. Dates before
// 1582 are Julian; later ones are as the sources give them, which for
// India is usually the conventional (Gregorian-era) date.
export type HDate = {
  value: string;
  precision: Precision;
  certainty: Certainty;
  calendar?: "julian" | "gregorian";
  alternatives?: { value: string; source: string }[];
};

export type Source = { ref: string; page?: string; url?: string; id?: string; note?: string };

// Tiers: 1 academic works in hand, 2 public-domain chronicles, 3 reference
// works, 4 Wikipedia (as a pointer) and Wikidata.
export type Reference = { title: string; author?: string; year?: number; url?: string; tier: 1 | 2 | 3 | 4 };

type Base = { id: string; sources: Source[]; wikidata?: string; notes?: string };

export type Person = Base & {
  type: "person";
  name: string;
  otherNames?: string[];
  born?: HDate;
  died?: HDate;
  gender?: "m" | "f" | "unknown";
  titles?: string[];
  bio?: string;
  hook?: string; // one line to remember them by, written for this site
  epithet?: string; // the one big idea: "The Builder"
  famous?: boolean; // hand override for the "Famous only" view: true always shows them, false always hides them
  gk?: boolean; // asked in exams and quizzes but dropped from today's NCERT books: shown with a GK tag
};

export type Dynasty = Base & { type: "dynasty"; name: string; founded?: HDate; ended?: HDate; parent?: string };

export type Polity = Base & {
  type: "polity";
  name: string;
  rulerWord?: string; // what its ruler is called: Sultan, Nawab; else Emperor for an empire, King otherwise
  numbered?: boolean; // false when the data holds only part of the line, so "13th King" would mislead
  dynasty?: string;
  from?: HDate;
  to?: HDate;
  capitals?: { place: string; from?: HDate; to?: HDate }[];
};

export type Reign = Base & {
  type: "reign";
  person: string;
  polity: string;
  start: HDate;
  end: HDate;
  began?: string; // how it began: succession, coup, conquest
  ended?: string; // how it ended: death, deposed, abdicated
  coRule?: boolean;
};

// phase: a span of time ("Mature Harappan"); find: a discovery or dig;
// artefact: an object; the rest are what they say.
export type EventKind = "battle" | "siege" | "treaty" | "founding" | "death" | "building" | "phase" | "find" | "artefact" | "other";

export type Event = Base & {
  type: "event";
  kind: EventKind;
  winners?: string[]; // the side (polity id or side label) that won; [] when no clear winner; the `against` label or another plain label when the winner has no card
  series?: { title: string; n: number; of?: number }; // a run of wars told together: "The battles of Panipat", 1 of 3; of = how many the series had, when the data holds fewer
  against?: string; // battles and sieges only: the other side's name when no fighter of theirs has a card ("The Mongols")
  name: string;
  date: HDate;
  end?: HDate;
  place?: string;
  summary: string;
  outcome?: string;
  significance: 1 | 2 | 3;
};

export type Place = Base & {
  type: "place";
  name: string;
  modernName?: string;
  lat: number;
  lon: number;
  kind: "city" | "fort" | "battlefield" | "region" | "site";
};

// A chapter is one box on the canvas: a period or a house. shape "tree"
// draws the houses rooted at roots plus any ordered lists of rulers whose
// kinship is unknown; shape "timeline" draws lanes of event cards.
export type Chapter = Base & {
  type: "chapter";
  title: string;
  order: number;
  from: HDate;
  to: HDate;
  hook: string; // one plain line: what this chapter is about
  shape: "tree" | "timeline";
  roots?: string[]; // person ids whose ancestors and descendants form the trees
  lists?: { title: string; members: string[]; note?: string; word?: string }[]; // people drawn in a row; word = what a non-ruler in it is called (General, Leader)
  lanes?: { title: string; items: string[] }[]; // event ids, drawn left to right
  intro?: string;
  mattered?: string[];
  quiz?: { q: string; options: string[]; answer: number }[];
};

export type Node = Person | Dynasty | Polity | Reign | Event | Place | Chapter;
export type NodeType = Node["type"];

export type EdgeType =
  | "child_of"
  | "spouse_of"
  | "succeeded_by"
  | "member_of"
  | "fought_in"
  | "happened_at"
  | "caused"
  | "related_to";

// kind on a child_of edge: birth (default), adopted, or tradition when
// only later texts claim the link.
export type Edge = {
  type: EdgeType;
  from: string;
  to: string;
  kind?: "birth" | "adopted" | "tradition";
  label?: string;
  side?: string;
  role?: string;
  start?: HDate;
  end?: HDate;
  sources: Source[];
};

export type Graph = { nodes: Map<string, Node>; edges: Edge[]; references: Record<string, Reference> };
