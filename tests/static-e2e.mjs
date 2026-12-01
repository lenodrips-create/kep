/**
 * End-to-end test of the browser-only (GitHub Pages) build. Serves dist-pages/
 * under /kep/ like GitHub Pages does and drives the editor with Playwright.
 * Run `npm run build:pages` first.
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import JSZip from 'jszip';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'dist-pages');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (!url.startsWith('/kep/')) { res.writeHead(404); return res.end('not found'); }
  let file = path.join(root, url.slice(5) || 'index.html');
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/kep/`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kep-static-'));
let failures = 0, total = 0;
const ok = (name, cond, detail = '') => { total++; if (!cond) failures++; console.log(`${cond ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`); };
async function waitFor(fn, timeout = 8000) { const t = Date.now(); while (Date.now() - t < timeout) { try { if (await fn()) return true; } catch {} await new Promise((r) => setTimeout(r, 100)); } return false; }

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/net::|Failed to load resource|ERR_/.test(m.text()) && errors.push(m.text()));
const frame = () => page.frameLocator('[data-testid=canvas-frame]');
try {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  ok('App loads from a sub-path (like username.github.io/kep/)', await page.getByRole('heading', { name: 'Projects' }).isVisible());
  ok('Browser storage notice is shown', await page.locator('[data-testid=storage-notice]').isVisible());

  // create from a template
  await page.getByRole('link', { name: 'Templates', exact: true }).click();
  await page.locator('[data-testid=template-card]').first().hover();
  await page.getByRole('button', { name: 'Use template' }).first().click();
  await page.locator('[role=dialog] input').fill('My Consulting Site');
  await page.getByRole('button', { name: 'Create site' }).click();
  await page.waitForSelector('[data-testid=editor]');
  ok('Template opens in the editor (hash route)', page.url().includes('#/editor/'));
  await waitFor(() => frame().locator('h1').first().isVisible());
  ok('Canvas renders the template', (await frame().locator('.c-navbar').count()) === 1);

  // edit
  await frame().locator('h1').first().click();
  await page.locator('[data-testid=prop-text]').fill('Edited on GitHub Pages');
  await waitFor(async () => (await frame().locator('h1').first().textContent()) === 'Edited on GitHub Pages');
  ok('Editing updates the canvas', (await frame().locator('h1').first().textContent()) === 'Edited on GitHub Pages');
  await page.locator('[data-testid=add-gallery]').click();
  ok('Adding elements works', (await frame().locator('[data-ktype=gallery]').count()) >= 1);
  await waitFor(async () => !(await page.evaluate(() => window.__kepEditor.getState().dirty)), 6000);

  // persistence across reloads (IndexedDB)
  await page.reload({ waitUntil: 'networkidle' });
  await waitFor(() => frame().locator('h1').first().isVisible());
  ok('Changes survive a page reload (saved in the browser)', (await frame().locator('h1').first().textContent()) === 'Edited on GitHub Pages');

  // pages
  await page.locator('[data-testid=rail-pages]').click();
  await page.locator('[data-testid=add-page]').click();
  await page.locator('[data-testid=page-name-input]').fill('Careers');
  await page.locator('[data-testid=create-page]').click();
  await waitFor(async () => (await frame().locator('.c-navbar__link', { hasText: 'Careers' }).count()) > 0);
  ok('New page appears in the navigation', (await frame().locator('.c-navbar__link', { hasText: 'Careers' }).count()) > 0);

  // AI assistant (in-browser engine)
  await page.evaluate(() => window.__kepEditor.getState().setPage(window.__kepEditor.getState().project.pages[0].id));
  await page.locator('[data-testid=tab-ai]').click();
  await page.locator('[data-testid=ai-input]').fill('Add a pricing section below the hero');
  await page.locator('[data-testid=ai-send]').click();
  await waitFor(async () => (await frame().locator('.c-pricing').count()) > 0, 8000);
  ok('AI assistant works without a server', (await frame().locator('.c-pricing').count()) > 0);

  // assets
  await page.locator('[data-testid=tab-design]').click();
  await page.locator('[data-testid=rail-assets]').click();
  const png = path.join(tmp, 'photo.png');
  fs.writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVQI12P8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64'));
  await page.locator('[data-testid=asset-upload-input]').setInputFiles(png);
  await waitFor(async () => (await page.locator('[data-testid=asset-item]').count()) === 1);
  ok('Image upload works (stored in the browser)', (await page.locator('[data-testid=asset-item]').count()) === 1);
  await page.evaluate(async () => {
    const s = window.__kepEditor.getState();
    const id = s.assets[0].id;
    s.update('set image', (d) => { const w = (ns) => ns.forEach((n) => { if (n.type === 'image') n.props.src = 'asset:' + id; n.children && w(n.children); }); w(d.pages[0].elements); });
  });
  await waitFor(async () => (await frame().locator('img[src^="blob:"]').count()) > 0);
  ok('Uploaded images render on the canvas', (await frame().locator('img[src^="blob:"]').count()) > 0);

  // preview with page navigation
  await page.locator('[data-testid=open-preview]').click();
  const pf = page.frameLocator('[data-testid=preview-modal] iframe');
  await waitFor(() => pf.locator('.c-navbar').isVisible());
  await pf.locator('.c-navbar__link', { hasText: 'Services' }).click();
  await waitFor(async () => (await pf.locator('h1').first().textContent())?.includes('Engagements'));
  ok('Preview works and page links navigate', (await pf.locator('h1').first().textContent())?.includes('Engagements'));
  await page.locator('[aria-label="Close preview"]').click();

  // export
  await page.locator('[data-testid=open-export]').click();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.locator('[data-testid=download-zip]').click()]);
  const zipPath = path.join(tmp, 'site.zip');
  await dl.saveAs(zipPath);
  const zip = await JSZip.loadAsync(fs.readFileSync(zipPath));
  const names = Object.keys(zip.files);
  const r = names[0].split('/')[0];
  ok('ZIP export works in the browser version', ['index.html', 'services.html', 'careers.html', 'css/style.css', 'js/main.js'].every((f) => zip.file(`${r}/${f}`)));
  ok('ZIP contains the uploaded image', names.some((n) => /assets\/images\/photo-.*\.png$/.test(n)));
  ok('Exported HTML references local image files', /src="assets\/images\/photo-[a-z0-9]+\.png"/.test(await zip.file(`${r}/index.html`).async('string')));
  await page.keyboard.press('Escape');

  // dashboard thumbnail
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await waitFor(async () => (await page.locator('[data-testid=project-card]').count()) === 1);
  ok('Dashboard lists the saved project', (await page.locator('[data-testid=project-card]').count()) === 1);
  ok('No uncaught errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (err) {
  ok('Unexpected error', false, err.stack);
} finally {
  await browser.close();
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\n${total - failures}/${total} static-build checks passed`);
  process.exit(failures ? 1 : 0);
}
