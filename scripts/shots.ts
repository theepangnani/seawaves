// Visual loop capture: npm run shots -- styleguide programs/u9-summer
// Needs `npm run dev`. Use localhost, not 127.0.0.1: dev mode blocks its scripts on other hosts. Set SHOTS_BASE_URL if it is not on port 3000.
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const base = new URL(process.env.SHOTS_BASE_URL ?? 'http://localhost:3000');
if (!['127.0.0.1', 'localhost'].includes(base.hostname)) {
  throw new Error(`Refusing ${base.hostname}: screenshots are for local servers with fictional data only.`);
}

const args = process.argv.slice(2);
const mangled = args.find((arg) => /^[a-z]:/i.test(arg));
if (mangled) throw new Error(`Git Bash turned a route into "${mangled}". Leave out the leading slash: programs, not /programs.`);
const routes = args.length ? args : [''];

const OUT = 'shots';
const VIEWPORTS = [{ width: 390, height: 844 }, { width: 1280, height: 800 }];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const report = [];
let failed = false;

for (const route of routes) {
  const path = `/${route.replace(/^\/+/, '')}`;
  const name = path === '/' ? 'home' : path.slice(1).replace(/[^\w-]+/g, '-');
  for (const viewport of VIEWPORTS) {
    const context = await browser.newContext({ viewport, colorScheme: 'light', reducedMotion: 'reduce' });
    const page = await context.newPage();
    const status = (await page.goto(new URL(path, base).href, { waitUntil: 'load' }))?.status() ?? 0;
    await page.evaluate(() => document.fonts.ready);
    // Next's development badge is not part of the page.
    await page.addStyleTag({ content: 'nextjs-portal { display: none }' });
    await page.screenshot({ path: `${OUT}/${name}-${viewport.width}.png`, fullPage: true });

    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    failed ||= status >= 400 || overflow || violations.length > 0;
    report.push({ path, width: viewport.width, status, overflow, violations });
    console.log(`${path} @${viewport.width}: HTTP ${status}, ${violations.length} axe violation(s)${overflow ? ', scrolls sideways' : ''}`);
    for (const { id, impact, nodes } of violations) console.log(`  ${impact} ${id}: ${nodes.map((n) => n.target).join(', ')}`);
    await context.close();
  }
}

await browser.close();
writeFileSync(`${OUT}/axe.json`, JSON.stringify(report, null, 2));
process.exitCode = failed ? 1 : 0;
