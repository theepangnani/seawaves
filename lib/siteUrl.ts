/** Absolute address on the public site, for link previews and anything read outside the browser. */
export const siteUrl = (path: string) => new URL(path, process.env.SITE_URL || 'http://localhost:3000').href;
