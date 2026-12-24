import { readFileSync } from 'node:fs';

/** One address to request, and the status a signed-out visitor must get. */
export type Target = {
  path: string;
  status: number;
  /** Pages are also requested as the React payload. Route handlers and files are not. */
  isPage: boolean;
  /** The seeded program whose details this page shows. */
  detailsOf?: string;
  /** Must be on the page, so that an empty or failed page can't pass as a clean one. */
  shows?: string;
  /** The same, for a page that is only checked this way when it is rendered per request. */
  showsWhenLive?: RegExp;
};
type Recipe = Omit<Target, 'isPage'>[];

// Written by `next build` from the app folder: the exact routes the tested server answers.
const MANIFEST = '.next/app-path-routes-manifest.json';

// 404 when signed out. admin-programs.spec.ts and admin-data.spec.ts check that.
const ADMIN_ONLY = ['/admin/(guarded)/', '/api/admin/'];

// supabase/seed.sql. The public gets a 404 for a draft.
export const SEEDED_PROGRAMS = [
  { slug: 'u9-open', status: 200, shows: 'U9 Learn to Play' },
  { slug: 'u13-closed', status: 200, shows: 'U13 Development Squad' },
  { slug: 'u16-draft', status: 404 },
];
const eachProgram = (suffix: string): Recipe =>
  SEEDED_PROGRAMS.map(({ slug, ...rest }) => ({ path: `/programs/${slug}${suffix}`, ...rest }));

/** Routes that need more than "request it and expect a 200". */
const RECIPES: Record<string, Recipe> = {
  // Home lists open programs once it reads the database. Any link to one will do: which ones fit depends on their dates.
  '/': [{ path: '/', status: 200, showsWhenLive: /"\/programs\/[a-z0-9-]+\\?"/ }],
  '/_global-error': [], // The built-in error page. It has no address of its own.
  '/_not-found': [{ path: '/no-such-page', status: 404 }],
  '/styleguide': [{ path: '/styleguide', status: 404 }],
  '/auth/callback': [{ path: '/auth/callback', status: 303 }],
  '/auth/signout': [{ path: '/auth/signout', status: 405 }],
  '/programs': [{ path: '/programs', status: 200, shows: 'U9 Learn to Play' }, { path: '/programs?age=U9', status: 200, shows: 'U9 Learn to Play' }],
  '/programs/[slug]': eachProgram('').map((target, i) => ({ ...target, detailsOf: SEEDED_PROGRAMS[i].slug })),
  '/programs/[slug]/enroll': eachProgram('/enroll'),
  '/programs/[slug]/enroll/done': [...eachProgram('/enroll/done?status=enrolled'), ...eachProgram('/enroll/done?status=waitlist&age=1')],
};

/** Every public address. Throws on a route it doesn't know how to request, so a new one can't be skipped silently. */
export function publicTargets(): Target[] {
  const routes = Object.entries<string>(JSON.parse(readFileSync(MANIFEST, 'utf8')))
    .filter(([file]) => !ADMIN_ONLY.some((prefix) => file.startsWith(prefix)));

  const served = new Set(routes.map(([, route]) => route));
  const gone = Object.keys(RECIPES).filter((route) => !served.has(route));
  if (gone.length) throw new Error(`The leak gate expects routes the build does not have: ${gone.join(', ')}`);

  return routes.flatMap(([file, route]) => {
    if (!Object.hasOwn(RECIPES, route) && route.includes('[')) {
      throw new Error(`New public route ${route}: add it to RECIPES in tests/e2e/helpers/routes.ts, so the leak gate covers it`);
    }
    const recipe = RECIPES[route] ?? [{ path: route, status: 200 }];
    return recipe.map((target) => ({ ...target, isPage: file.endsWith('/page') }));
  });
}
