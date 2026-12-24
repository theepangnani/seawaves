/**
 * For Supabase's session cookies. Only the server uses them, so page scripts can't read them. The library's
 * own defaults would let them. `secure` follows the site's address, because local development is plain http.
 */
export const sessionCookies = () => ({ httpOnly: true, secure: process.env.SITE_URL?.startsWith('https:') ?? false });
