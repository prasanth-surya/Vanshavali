// The fame signals pulled by scripts/importance.ts, behind the "Famous
// only" view: Wikipedia languages, English page views, Pantheon's index,
// and NCERT school-book mentions, per person id.
import data from "../../data/importance.json";

export type Signal = { qid?: string; title?: string; sitelinks?: number; views?: number; hpi?: number; ncert?: { books: string[]; mentions: number } };
export const signals = (data as { people: Record<string, Signal> }).people;
