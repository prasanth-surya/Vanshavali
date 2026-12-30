// The address the site is served at, for canonical links, the sitemap and
// share images. Cloudflare Pages serves it at the root; the GitHub Pages
// build sets SITE_URL to its folder address instead.
export const site = process.env.SITE_URL ?? "https://bharat-vanshavali.pages.dev";
