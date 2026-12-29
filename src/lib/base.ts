// Files under public/ are served under the site's base path. Links and
// routes get it from Next; plain image paths need it added by hand.
export const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const asset = (path: string) => (path.startsWith("/") ? `${base}${path}` : path);
