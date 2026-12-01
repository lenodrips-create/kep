/**
 * End-to-end test: starts the built server on a temporary data directory and
 * drives the real editor in Chromium (Playwright). Run `npm run build` first.
 *
 *   node tests/e2e.mjs            (set E2E_SHOTS=dir to save screenshots)
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = 4310 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kep-e2e-'));
const shots = process.env.E2E_SHOTS;
let failures = 0;
const results = [];

function ok(name, cond, detail = '') {
  results.push(`${cond ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
  console.log(results[results.length - 1]);
  if (!cond) failures++;
}

async function waitFor(fn, timeout = 8000, step = 100) {
  const start = Date.now();
  for (;;) {
    try {
      const v = await fn();
      if (v) return v;
    } catch {}
    if (Date.now() - start > timeout) return null;
    await new Promise((r) => setTimeout(r, step));
  }
}

const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(root, 'dist-server/server.js')], { env: { ...process.env, KEP_PORT: String(PORT), KEP_DATA_DIR: dataDir, ANTHROPIC_API_KEY: '', KEP_USE_CLAUDE: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
server.stderr.on('data', (d) => process.env.E2E_VERBOSE && process.stderr.write(d));
await waitFor(async () => (await fetch(`${BASE}/api/health`)).ok, 15000);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/net::|Failed to load resource|ERR_/.test(m.text()) && errors.push(m.text()));
const shot = async (name) => shots && (await page.screenshot({ path: path.join(shots, `${name}.png`) }));
const store = (fn, arg) => page.evaluate(fn, arg);
const frame = () => page.frameLocator('[data-testid=canvas-frame]');

try {
  // ---------------------------------------------------------------- dashboard
  await page.goto(BASE, { waitUntil: 'networkidle' });
  ok('Dashboard loads', await page.getByRole('heading', { name: 'Projects' }).isVisible());
  await page.getByRole('button', { name: 'New site' }).click();
  await page.locator('[role=dialog] input').fill('E2E Bakery');
  await page.getByRole('button', { name: 'Create site' }).click();
  await page.waitForURL(/\/editor\//);
  await page.waitForSelector('[data-testid=editor]');
  const projectId = page.url().split('/editor/')[1];
  ok('Blank project created and editor opened', !!projectId);
  await waitFor(() => frame().locator('h1').first().isVisible());
  ok('Canvas renders the page', (await frame().locator('h1').first().textContent())?.includes('E2E Bakery'));
  await shot('01-editor-blank');

  // ---------------------------------------------------------------- drag & drop
  const zoom = await store(() => window.__kepEditor.getState().zoom);
  const iframeBox = await page.locator('[data-testid=canvas-frame]').boundingBox();
  const target = await frame().locator('[data-ktype=section] p.c-text').first().evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom - 4 }; });
  const src = await page.locator('[data-testid=add-button]').boundingBox();
  await page.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
  await page.mouse.down();
  await page.mouse.move(src.x + 60, src.y + 20, { steps: 4 });
  const dropX = iframeBox.x + target.x * zoom;
  const dropY = iframeBox.y + target.y * zoom;
  await page.mouse.move(dropX, dropY, { steps: 12 });
  const indicator = await store(() => !!window.__kepEditor.getState().dropIndicator);
  await page.mouse.up();
  ok('Drag shows a drop indicator', indicator);
  const btnCount = await frame().locator('[data-ktype=section] a.c-btn').count();
  ok('Dragging a Button onto the canvas inserts it into the section', btnCount >= 1, `${btnCount} button(s)`);
  const selectedType = await store(() => { const s = window.__kepEditor.getState(); const walk = (ns) => { for (const n of ns) { if (n.id === s.selectedId) return n.type; const r = n.children && walk(n.children); if (r) return r; } }; return walk(s.project.pages[0].elements); });
  ok('Inserted element is selected', selectedType === 'button');

  // click-to-insert
  await page.locator('[data-testid=add-image]').click();
  ok('Clicking a library item inserts it', (await frame().locator('[data-ktype=image]').count()) >= 1);

  // ---------------------------------------------------------------- select + inspector content
  await frame().locator('h1').first().click();
  await page.waitForSelector('[data-testid=inspector]');
  ok('Clicking an element selects it (inspector shows Heading)', await page.locator('[data-testid=inspector]').getByText('Title text').isVisible());
  await page.locator('[data-testid=prop-text]').fill('Fresh bread, baked daily');
  await waitFor(async () => (await frame().locator('h1').first().textContent()) === 'Fresh bread, baked daily');
  ok('Editing content in the inspector updates the canvas live', (await frame().locator('h1').first().textContent()) === 'Fresh bread, baked daily');

  // ---------------------------------------------------------------- design: font size via element CSS editor and Design tab
  await page.locator('[data-testid=inspector]').getByRole('button', { name: 'Advanced' }).click();
  await page.locator('[data-testid=element-css]').fill('font-size: 72px;\ncolor: rgb(200, 30, 60);\nmax-width: 820px;');
  await page.locator('[data-testid=apply-css]').click();
  const fs1 = await frame().locator('h1').first().evaluate((el) => getComputedStyle(el).fontSize + '|' + getComputedStyle(el).color);
  ok('Element CSS editor applies styles (two-way synced)', fs1 === '72px|rgb(200, 30, 60)', fs1);

  // ---------------------------------------------------------------- responsive
  await page.locator('[data-testid=inspector]').getByRole('button', { name: 'Design' }).click();
  await page.getByTitle('Mobile (≤ 767px)').first().click();
  await page.waitForTimeout(300);
  const frameWidth = await page.locator('[data-testid=canvas-frame]').evaluate((el) => el.clientWidth);
  ok('Mobile preview sets the canvas to 390px', frameWidth === 390, `${frameWidth}px`);
  await page.locator('[data-testid=inspector]').getByRole('button', { name: 'Advanced' }).click();
  await page.locator('[data-testid=element-css]').fill('font-size: 40px;');
  await page.locator('[data-testid=apply-css]').click();
  const mobileFs = await frame().locator('h1').first().evaluate((el) => getComputedStyle(el).fontSize);
  ok('Mobile-only font size applies on mobile', mobileFs === '40px', mobileFs);
  await page.getByTitle('Desktop', { exact: true }).first().click();
  await page.waitForTimeout(300);
  const desktopFs = await frame().locator('h1').first().evaluate((el) => getComputedStyle(el).fontSize);
  ok('Desktop keeps its own font size', desktopFs === '72px', desktopFs);
  const nodeStyles = await store(() => { const s = window.__kepEditor.getState(); return s.project.pages[0].elements[1].children[0].styles; });
  ok('Styles stored per breakpoint', nodeStyles.desktop?.fontSize === '72px' && nodeStyles.mobile?.fontSize === '40px');

  // ---------------------------------------------------------------- inline text editing
  const para = frame().locator('[data-ktype=section] p.c-text').first();
  await para.dblclick();
  await page.waitForTimeout(150);
  await page.keyboard.type('Sourdough, croissants and seasonal tarts.');
  await frame().locator('h1').first().click();
  await waitFor(async () => (await para.textContent()) === 'Sourdough, croissants and seasonal tarts.');
  ok('Double-click inline text editing commits to the project', (await para.textContent()) === 'Sourdough, croissants and seasonal tarts.');

  // ---------------------------------------------------------------- undo / redo
  await page.locator('[data-testid=undo]').click();
  const undone = await para.textContent();
  await page.locator('[data-testid=redo]').click();
  const redone = await para.textContent();
  ok('Undo and redo work', undone !== redone && redone === 'Sourdough, croissants and seasonal tarts.');

  // ---------------------------------------------------------------- sections
  await page.locator('[data-testid=add-button]').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Sections' }).click();
  await page.locator('[data-testid=section-pricing]').click();
  ok('Inserting a section preset (pricing) works', (await frame().locator('.c-pricing .c-plan').count()) === 3);

  // ---------------------------------------------------------------- multi-page + nav
  await page.locator('[data-testid=rail-pages]').click();
  await page.locator('[data-testid=add-page]').click();
  await page.locator('[data-testid=page-name-input]').fill('Our Story');
  await page.getByRole('button', { name: /^About/ }).click();
  await page.locator('[data-testid=create-page]').click();
  await page.waitForTimeout(300);
  ok('New page created from a layout', (await page.locator('[data-testid=page-row]').count()) === 2);
  const navLinks = await frame().locator('.c-navbar__link').allTextContents();
  ok('Navigation updates automatically with the new page', navLinks.includes('Our Story') && navLinks.includes('Home'), navLinks.join(', '));
  ok('New page reuses the site header and footer', (await frame().locator('.c-navbar').count()) === 1 && (await frame().locator('.c-footer').count()) === 1);

  // ---------------------------------------------------------------- save + persistence
  await waitFor(async () => !(await store(() => window.__kepEditor.getState().dirty)), 6000);
  const saved = await (await fetch(`${BASE}/api/projects/${projectId}`)).json();
  ok('Autosave persisted changes to the server', saved.pages.length === 2 && JSON.stringify(saved).includes('Fresh bread, baked daily'));
  await page.reload({ waitUntil: 'networkidle' });
  await waitFor(() => frame().locator('h1').first().isVisible());
  ok('Project survives a browser refresh', (await frame().locator('h1').first().textContent()) === 'Fresh bread, baked daily');

  // ---------------------------------------------------------------- AI assistant (built-in engine)
  await page.locator('[data-testid=tab-ai]').click();
  await page.locator('[data-testid=ai-input]').fill('Add testimonials below the hero');
  await page.locator('[data-testid=ai-send]').click();
  await waitFor(async () => (await page.locator('[data-testid=ai-message]').last().textContent())?.includes('Added'), 10000);
  await waitFor(async () => (await frame().locator('.c-testimonials').count()) > 0, 5000);
  ok('AI assistant edits the real project (testimonials added)', (await frame().locator('.c-testimonials').count()) > 0);
  await page.locator('[data-testid=ai-input]').fill('Make the navigation bar transparent');
  await page.locator('[data-testid=ai-send]').click();
  await waitFor(async () => (await frame().locator('.c-navbar.is-transparent').count()) > 0, 8000);
  ok('AI makes the navigation bar transparent', (await frame().locator('.c-navbar.is-transparent').count()) > 0);
  await page.locator('[data-testid=ai-input]').fill('Make this website look like a premium modern restaurant');
  await page.locator('[data-testid=ai-send]').click();
  await waitFor(async () => (await store(() => window.__kepEditor.getState().project.theme.fonts.heading)) === 'Cormorant Garamond', 8000);
  ok('AI restyles the site (premium restaurant theme)', (await store(() => window.__kepEditor.getState().project.theme.fonts.heading)) === 'Cormorant Garamond');
  await shot('02-editor-after-ai');

  // ---------------------------------------------------------------- code editor HTML round trip
  await page.locator('[data-testid=tab-design]').click();
  await page.locator('[data-testid=open-code]').click();
  await page.waitForSelector('[data-testid=code-editor] .cm-content');
  await page.locator('[data-testid=code-editor] .cm-content').click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type('\n<section><h2>Added from code</h2><p>Hand-written HTML becomes editable elements.</p></section>');
  await page.locator('[data-testid=apply-html]').click();
  await waitFor(async () => (await frame().locator('h2', { hasText: 'Added from code' }).count()) > 0);
  const codeNode = await store(() => JSON.stringify(window.__kepEditor.getState().project.pages[0].elements).includes('"Added from code"'));
  ok('Code editor HTML changes become visual elements', codeNode);
  await page.locator('[aria-label="Close code editor"]').click();

  // ---------------------------------------------------------------- assets
  await page.locator('[data-testid=rail-assets]').click();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVQI12P8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
  const pngPath = path.join(dataDir, 'logo-test.png');
  fs.writeFileSync(pngPath, png);
  await page.locator('[data-testid=asset-upload-input]').setInputFiles(pngPath);
  await waitFor(async () => (await page.locator('[data-testid=asset-item]').count()) > 0);
  ok('Image upload appears in the asset manager', (await page.locator('[data-testid=asset-item]').count()) === 1);
  const assetId = (await (await fetch(`${BASE}/api/projects/${projectId}/assets`)).json()).assets[0].id;
  await store(([id]) => { const s = window.__kepEditor.getState(); const walk = (ns) => { for (const n of ns) { if (n.type === 'image') return n.id; const r = n.children && walk(n.children); if (r) return r; } }; const imgId = walk(s.project.pages[0].elements); s.update('set image', (d) => { const w = (ns) => ns.forEach((n) => { if (n.id === imgId) n.props.src = 'asset:' + id; n.children && w(n.children); }); w(d.pages[0].elements); }); }, [assetId]);
  await waitFor(async () => (await store(() => !window.__kepEditor.getState().dirty)), 6000);

  // ---------------------------------------------------------------- preview
  await page.locator('[data-testid=open-preview]').click();
  await page.waitForSelector('[data-testid=preview-modal] iframe');
  const pf = page.frameLocator('[data-testid=preview-modal] iframe');
  await waitFor(() => pf.locator('.c-navbar').isVisible(), 8000);
  ok('Preview renders the live site', await pf.locator('.c-navbar').isVisible());
  await page.locator('[aria-label="Close preview"]').click();

  // ---------------------------------------------------------------- export ZIP
  await page.locator('[data-testid=open-export]').click();
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.locator('[data-testid=download-zip]').click()]);
  const zipPath = path.join(dataDir, 'export.zip');
  await download.saveAs(zipPath);
  const zip = await JSZip.loadAsync(fs.readFileSync(zipPath));
  const names = Object.keys(zip.files);
  const rootDir = names[0].split('/')[0];
  const has = (p) => !!zip.file(`${rootDir}/${p}`);
  ok('ZIP downloads from the browser', names.length > 5, `${names.length} entries, root "${rootDir}/"`);
  ok('ZIP has HTML pages for every page', has('index.html') && has('our-story.html'));
  ok('ZIP has css/style.css, css/responsive.css, js/main.js, js/navigation.js, README.txt', ['css/style.css', 'css/responsive.css', 'js/main.js', 'js/navigation.js', 'README.txt'].every(has));
  ok('ZIP includes uploaded images', names.some((n) => /assets\/images\/logo-test-.*\.png$/.test(n)));
  const indexHtml = await zip.file(`${rootDir}/index.html`).async('string');
  ok('Exported HTML links pages with relative URLs', indexHtml.includes('href="our-story.html"') && indexHtml.includes('href="index.html"'));
  ok('Exported HTML has no editor attributes', !/data-k(id|type|p)=/.test(indexHtml));
  ok('Exported HTML references local assets', /src="assets\/images\/logo-test-[a-z0-9]+\.png"/.test(indexHtml));
  await page.keyboard.press('Escape');

  // Open the exported site from disk in a fresh browser page and click through.
  const outDir = path.join(dataDir, 'site');
  for (const [name, file] of Object.entries(zip.files)) {
    if (file.dir) continue;
    const dest = path.join(outDir, name);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, await file.async('nodebuffer'));
  }
  const site = await ctx.newPage();
  const siteErrors = [];
  site.on('pageerror', (e) => siteErrors.push(e.message));
  await site.goto('file://' + path.join(outDir, rootDir, 'index.html'));
  ok('Exported site opens standalone (file://)', (await site.locator('h1').first().textContent()) === 'Fresh bread, baked daily');
  const styled = await site.locator('h1').first().evaluate((el) => getComputedStyle(el).fontSize);
  ok('Exported CSS is applied', styled === '72px', styled);
  await site.locator('.c-navbar__link', { hasText: 'Our Story' }).click();
  await site.waitForLoadState();
  ok('Internal navigation works in the exported site', site.url().endsWith('our-story.html'));
  await site.setViewportSize({ width: 390, height: 800 });
  await site.goto('file://' + path.join(outDir, rootDir, 'index.html'));
  const mobileH1 = await site.locator('h1').first().evaluate((el) => getComputedStyle(el).fontSize);
  ok('Exported responsive CSS applies on mobile', mobileH1 === '40px', mobileH1);
  const toggleVisible = await site.locator('.c-navbar__toggle').isVisible();
  await site.locator('.c-navbar__toggle').click();
  const menuOpen = await site.locator('.c-navbar').evaluate((el) => el.classList.contains('is-open'));
  ok('Mobile menu toggle works in the exported site', toggleVisible && menuOpen);
  ok('Exported site runs without JavaScript errors', siteErrors.length === 0, siteErrors.join('; '));
  await site.close();

  // ---------------------------------------------------------------- versions
  await page.locator('[data-testid=rail-versions]').click();
  await waitFor(async () => (await page.locator('[data-testid=version-row]').count()) > 1);
  ok('Version history lists AI and editor versions', (await page.locator('[data-testid=version-row]').count()) > 1);

  // ---------------------------------------------------------------- dashboard actions
  await page.goto(BASE, { waitUntil: 'networkidle' });
  ok('Dashboard lists the project', (await page.locator('[data-testid=project-card]').count()) === 1);
  ok('No uncaught errors in the editor', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (err) {
  ok('Unexpected test error', false, err.stack || String(err));
  await shot('error');
} finally {
  await browser.close();
  server.kill();
  console.log(`\n${results.length - failures}/${results.length} checks passed`);
  if (!process.env.E2E_KEEP) fs.rmSync(dataDir, { recursive: true, force: true });
  process.exit(failures ? 1 : 0);
}
