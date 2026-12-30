# Vanshavali

Indian history as family trees. Every ruling house from the Harappan cities to 1947 drawn on one canvas, on a shared year axis, so you can see who was alive at the same time: twenty-four chapters, from the Mauryas and Guptas to Kashmir, Odisha, the Nayakas, the Ahoms and the Raj. A second page lists all the wars down the years, and a map shows where each one happened. Click on anyone to read who they were.

There is also a "this year" slider (pick 1526 and see who was alive), a page to compare two rulers side by side, and a ten-question quiz built from the same data. Every chapter has a tour: press "Take the tour" and the canvas walks you from ruler to war to ruler, in order, with Back and Next (the short tour is the rulers and the big wars; the full one is everyone). On a phone the canvas turns into a list, chapter by chapter, and the tour becomes a card you swipe. The search box forgives spelling (Khilji finds Khalji) and finds wars and chapters as well as people. The whole canvas also exists as a plain page of text, for screen readers, printing and search engines.

I started this because I could never remember who came after whom. Vanshavali is the old word for a list of kings in order, which is basically what this is.

Live at https://bharat-vanshavali.pages.dev

Built with Next.js and React Flow. Everything is static, no backend.

## Run it

```
pnpm install
pnpm dev
```

`pnpm validate` checks the data (sources, dates, reign overlaps etc) and `pnpm build` makes the static site in `out/`.

## Data

All the people, reigns, wars and events are JSON files under `data/`, one folder per dynasty or period. Each fact has a source. Dates are kept at the precision we actually know, so "c. 1450" stays "c. 1450".

Portraits come from Wikimedia Commons (credits on each page). The "famous only" view uses Wikipedia page views, Pantheon's popularity index and how often NCERT textbooks mention someone. Summaries are my own words, nothing copied from Wikipedia.

If you spot a mistake, open an issue and tell me where I can check it.

## Licence

Code is MIT. Data in `data/` is CC BY 4.0.
