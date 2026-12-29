# Vanshavali

Vanshavali is the Sanskrit word for a line of rulers written down in order, which is what this site draws.

A site for exploring the history of India as one connected whole, from the Harappan cities to 1947: who ruled, who they descended from and married, who they fought, and what happened when. Written in plain words for school students.

- `/` is the whole story on one canvas: every ruling house as a family tree on a shared axis of years, so people who lived at the same time sit level, with the years pinned on a rail at the left and the ages as coloured bands. It opens on the famous only and with one line per family; switches show everyone and a line per child. Each chapter can be hidden with its eye in the menu.
- `/wars` is every battle and siege down one timeline of years, in two columns: who fought whom and who won on the card, the whole story in the panel. The same Famous only switch keeps the top wars; a Years across switch runs the same timeline left to right.
- `/p/<person>` and `/e/<event>` are one page per person and per event.

Every fact in `data/` carries a source and a certainty. Dates are stored at the precision actually known, so a year is never shown as 1 January. Facts that rest only on Wikidata or Wikipedia are marked as estimates.

## Running it

```
pnpm install
pnpm dev        # http://localhost:3000
pnpm validate   # checks the data: sources, dates, impossible lives, overlapping reigns, war winners
pnpm typecheck
pnpm lint
pnpm build      # static export in out/
```

## Data

- `data/references.json`: the works cited, with a tier (1 academic, 2 primary chronicle, 3 reference work, 4 Wikipedia or Wikidata).
- `data/places.json`: places with coordinates.
- `data/<folder>/`: people, dynasties, polities, reigns, events, edges and chapters for one house or period. A battle may carry a `series` (the three battles of Panipat), an `against` label for a side with no cards, and `winners`.
- `data/portraits.json` and `public/portraits/`: pictures from Wikimedia Commons with their credits, pulled by `scripts/portraits.ts`.
- `data/importance.json`: the fame signals behind the Famous only switch (Wikipedia languages and page views, Pantheon's index, NCERT school-book mentions), pulled by `scripts/importance.ts`. Who counts as famous is decided in `src/lib/tree/famous.ts`; a person's `famous: true | false` overrides it, and `gk: true` marks a name exams still ask about.

Summaries are written for this site; nothing is copied from Wikipedia. Fame data from Pantheon (pantheon.world) is CC BY-SA 4.0.

## Mistakes

The data was compiled from open data and reference works, not by historians. If something is wrong, open an issue saying what and where it can be checked.

## Licences

Code: MIT (`LICENSE`). Data in `data/`: CC BY 4.0 (`data/LICENSE`), with facts drawn from Wikidata (CC0) and the works cited.

