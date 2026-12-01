/**
 * MCP integration test: connects real MCP clients (Streamable HTTP and stdio)
 * to Kep and verifies tools, permissions, confirmations, versioning and that
 * an open editor updates live. Run `npm run build` first.
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = 4900 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kep-mcp-'));
let failures = 0;
let total = 0;
const ok = (name, cond, detail = '') => {
  total++;
  if (!cond) failures++;
  console.log(`${cond ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, timeout = 8000) {
  const t = Date.now();
  while (Date.now() - t < timeout) {
    try { if (await fn()) return true; } catch {}
    await wait(100);
  }
  return false;
}

const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(root, 'dist-server/server.js')], { env: { ...process.env, KEP_PORT: String(PORT), KEP_DATA_DIR: dataDir, ANTHROPIC_API_KEY: '' }, stdio: 'ignore' });
await waitFor(async () => (await fetch(`${BASE}/api/health`)).ok, 15000);
const post = async (url, body) => (await fetch(BASE + url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
const text = (r) => r.content.map((c) => c.text).join('\n');

let browser;
try {
  const tpl = await post('/api/projects', { templateId: 'summit-consulting' });
  const editorTok = (await post('/api/tokens', { name: 'Claude Code', scopes: ['read', 'write', 'export'] })).token;
  const adminTok = (await post('/api/tokens', { name: 'Admin', scopes: ['read', 'write', 'delete', 'export'] })).token;
  const otherProject = await post('/api/projects', { name: 'Private site' });
  const limitedTok = (await post('/api/tokens', { name: 'Limited', scopes: ['read'], projects: [tpl.id] })).token;

  // ---- unauthenticated access is rejected
  const anon = await fetch(`${BASE}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: '{}' });
  ok('MCP endpoint rejects requests without a token', anon.status === 401);
  const bad = await fetch(`${BASE}/mcp`, { method: 'POST', headers: { authorization: 'Bearer kep_wrong', 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: '{}' });
  ok('MCP endpoint rejects invalid tokens', bad.status === 401);

  // ---- connect over Streamable HTTP
  const client = new Client({ name: 'kep-test', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${editorTok}` } } }));
  const { tools } = await client.listTools();
  const names = tools.map((t) => t.name);
  const required = ['get_project', 'list_projects', 'get_pages', 'get_page_content', 'create_page', 'delete_page', 'update_page', 'add_element', 'update_element', 'delete_element', 'move_element', 'update_styles', 'add_section', 'generate_website', 'inspect_website', 'export_website', 'get_project_files'];
  ok('HTTP client lists all required tools', required.every((n) => names.includes(n)), `${names.length} tools`);
  ok('Destructive tools are annotated', tools.find((t) => t.name === 'delete_page')?.annotations?.destructiveHint === true);

  const list = JSON.parse(text(await client.callTool({ name: 'list_projects', arguments: {} })).split('\n\n').slice(1).join('\n\n'));
  ok('list_projects returns projects', list.some((p) => p.id === tpl.id));

  // ---- open the editor so we can verify live updates
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
  await page.goto(`${BASE}/editor/${tpl.id}`, { waitUntil: 'networkidle' });
  const frame = page.frameLocator('[data-testid=canvas-frame]');
  await waitFor(() => frame.locator('.c-navbar').isVisible());

  const outline = text(await client.callTool({ name: 'get_page_content', arguments: { projectId: tpl.id, pageId: 'home' } }));
  const heroId = /- section \[([a-z0-9]+)\] name="Hero"/.exec(outline)?.[1];
  ok('get_page_content returns an outline with element ids', !!heroId);

  const added = await client.callTool({ name: 'add_section', arguments: { projectId: tpl.id, pageId: 'home', preset: 'faq', position: 'after', relativeTo: heroId } });
  ok('add_section inserts a preset after the hero', !added.isError, text(added).split('\n')[0]);
  const live = await waitFor(async () => (await frame.locator('.c-accordion').count()) > 0);
  ok('Open editor updates live after an MCP change', live);

  const h1 = /- heading \[([a-z0-9]+)\] h1/.exec(outline)?.[1];
  const upd = await client.callTool({ name: 'update_element', arguments: { projectId: tpl.id, elementId: h1, props: { text: 'Strategy that <mark>compounds</mark>' } } });
  ok('update_element changes content', !upd.isError);
  const sty = await client.callTool({ name: 'update_styles', arguments: { projectId: tpl.id, elementId: h1, breakpoint: 'mobile', styles: { fontSize: '38px' } } });
  ok('update_styles sets responsive styles', !sty.isError);
  const unsafe = await client.callTool({ name: 'update_styles', arguments: { projectId: tpl.id, elementId: h1, styles: { background: 'url(javascript:alert(1))' } } });
  ok('Unsafe style values are rejected', unsafe.isError === true, text(unsafe));
  const badType = await client.callTool({ name: 'add_element', arguments: { projectId: tpl.id, pageId: 'home', type: 'not-a-thing' } });
  ok('Invalid element types are rejected with a helpful error', badType.isError === true && /Valid types/.test(text(badType)));
  await waitFor(async () => (await frame.locator('h1').first().textContent()) === 'Strategy that compounds');
  ok('Editor shows the MCP text edit', (await frame.locator('h1').first().textContent()) === 'Strategy that compounds');

  const el = await client.callTool({ name: 'add_element', arguments: { projectId: tpl.id, pageId: 'home', type: 'heading', props: { text: 'Added by Claude', level: 'h2' } } });
  const newId = JSON.parse(text(el).split('\n\n').slice(1).join('\n\n')).id;
  ok('add_element at page level is wrapped in a section', /inside new section/.test(text(el)));
  const created = await client.callTool({ name: 'create_page', arguments: { projectId: tpl.id, name: 'Careers', kind: 'about' } });
  ok('create_page creates a full page', !created.isError && /Created page "Careers"/.test(text(created)));
  const mv = await client.callTool({ name: 'move_element', arguments: { projectId: tpl.id, elementId: newId, parentId: heroId, index: 0 } });
  ok('move_element moves into another container', !mv.isError, text(mv));

  // ---- destructive operations require permission + confirmation
  const del1 = await client.callTool({ name: 'delete_page', arguments: { projectId: tpl.id, pageId: 'careers' } });
  ok('delete_page is refused without the delete permission', del1.isError === true && /permission/.test(text(del1)));
  const admin = new Client({ name: 'kep-admin', version: '1.0.0' });
  await admin.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${adminTok}` } } }));
  const del2 = await admin.callTool({ name: 'delete_page', arguments: { projectId: tpl.id, pageId: 'careers' } });
  ok('delete_page without confirm only describes the change', !del2.isError && /Confirmation required/.test(text(del2)));
  const pagesBefore = (await (await fetch(`${BASE}/api/projects/${tpl.id}`)).json()).pages.length;
  const del3 = await admin.callTool({ name: 'delete_page', arguments: { projectId: tpl.id, pageId: 'careers', confirm: true } });
  const pagesAfter = (await (await fetch(`${BASE}/api/projects/${tpl.id}`)).json()).pages.length;
  ok('delete_page with confirm: true deletes', !del3.isError && pagesAfter === pagesBefore - 1);
  const undo = await admin.callTool({ name: 'undo_last_change', arguments: { projectId: tpl.id, confirm: true } });
  const restored = (await (await fetch(`${BASE}/api/projects/${tpl.id}`)).json()).pages.length;
  ok('undo_last_change rolls back the deletion', !undo.isError && restored === pagesBefore, text(undo));
  const versions = JSON.parse(text(await client.callTool({ name: 'list_versions', arguments: { projectId: tpl.id } })));
  ok('Every MCP change is versioned', versions.filter((v) => v.source === 'mcp').length >= 5, `${versions.length} versions`);

  // ---- project-level permissions
  const limited = new Client({ name: 'kep-limited', version: '1.0.0' });
  await limited.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${limitedTok}` } } }));
  const denied = await limited.callTool({ name: 'get_project', arguments: { projectId: otherProject.id } });
  ok('Tokens limited to specific projects cannot read others', denied.isError === true && /not allowed/.test(text(denied)));
  const readonly = await limited.callTool({ name: 'update_element', arguments: { projectId: tpl.id, elementId: h1, props: { text: 'nope' } } });
  ok('Read-only tokens cannot write', readonly.isError === true);
  const limitedList = await limited.callTool({ name: 'list_projects', arguments: {} });
  ok('list_projects only shows permitted projects', !text(limitedList).includes(otherProject.id));

  // ---- inspect, files, export, generate
  const insp = JSON.parse(text(await client.callTool({ name: 'inspect_website', arguments: { projectId: tpl.id } })));
  ok('inspect_website returns a structured report', typeof insp.summary?.warnings === 'number' && Array.isArray(insp.issues));
  const files = JSON.parse(text(await client.callTool({ name: 'get_project_files', arguments: { projectId: tpl.id } })));
  ok('get_project_files lists the export files', files.some((f) => f.path === 'css/responsive.css') && files.some((f) => f.path === 'services.html'));
  const css = text(await client.callTool({ name: 'get_project_files', arguments: { projectId: tpl.id, path: 'css/responsive.css' } }));
  ok('get_project_files returns file content', css.includes('font-size: 38px'));
  const exp = await client.callTool({ name: 'export_website', arguments: { projectId: tpl.id, bundleRemoteImages: false, bundleFonts: false } });
  const expData = JSON.parse(text(exp).split('\n\n').slice(1).join('\n\n'));
  ok('export_website builds a ZIP on disk', !exp.isError && fs.existsSync(expData.path) && expData.sizeBytes > 5000, `${Math.round(expData.sizeBytes / 1024)} KB`);
  const dl = await fetch(expData.downloadUrl.replace(/^https?:\/\/[^/]+/, BASE));
  ok('Export download URL works', dl.ok && dl.headers.get('content-type')?.includes('zip'));
  const gen = await client.callTool({ name: 'generate_website', arguments: { prompt: 'A professional homepage for a plumbing company called FlowRight Plumbing in Austin' } });
  ok('generate_website creates a new multi-page project', !gen.isError && /Created new project "FlowRight Plumbing"/.test(text(gen)), text(gen).split('\n')[0]);

  // ---- stdio transport (bridge to the authenticated HTTP API)
  const stdio = new Client({ name: 'kep-stdio', version: '1.0.0' });
  await stdio.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(root, 'dist-server/mcp-stdio.js')], env: { ...process.env, KEP_URL: BASE, KEP_TOKEN: editorTok }, stderr: 'ignore' }));
  const stdioTools = await stdio.listTools();
  ok('stdio bridge lists the same tools', stdioTools.tools.length === tools.length);
  const stdioPages = await stdio.callTool({ name: 'get_pages', arguments: { projectId: tpl.id } });
  ok('stdio bridge calls tools', !stdioPages.isError && text(stdioPages).includes('services.html'));
  await stdio.close();

  // ---- audit log
  const audit = await (await fetch(`${BASE}/api/audit`)).json();
  ok('Audit log records MCP activity', audit.some((a) => a.tool === 'add_section') && audit.some((a) => a.tool === 'delete_page' && a.tokenName === 'Admin'));
  await client.close();
  await admin.close();
  await limited.close();
} catch (err) {
  ok('Unexpected error', false, err.stack);
} finally {
  await browser?.close();
  server.kill();
  fs.rmSync(dataDir, { recursive: true, force: true });
  console.log(`\n${total - failures}/${total} MCP checks passed`);
  process.exit(failures ? 1 : 0);
}
