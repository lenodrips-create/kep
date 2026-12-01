/**
 * HTTP API used by the Kep editor UI (local only) and the token-authenticated
 * external API (/api/v1) used by the stdio MCP bridge and scripts.
 */
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import type { Project, TokenScope } from '../shared/types';
import { blankProject } from '../shared/ops';
import { projectFromTemplate, TEMPLATES } from '../shared/templates';
import { generateSite } from '../shared/generator';
import { buildSite } from '../shared/site';
import { Store, StoreError, ALLOWED_MIME } from './store';
import { events } from './events';
import { bearerAuth, localOnly } from './auth';
import { runTool, toolJsonSchemas, type ToolContext } from './tools';
import { runAssistant, claudeConfigured, CLAUDE_MODEL, type AiEvent } from './ai';
import { exportProjectZip } from './exporter';
import { publicBaseUrl } from './mcp';

type Handler = (req: Request, res: Response) => unknown | Promise<unknown>;

/** Wrap async handlers and map StoreError -> HTTP status. */
const h = (fn: Handler) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    const out = await fn(req, res);
    if (out !== undefined && !res.headersSent) res.json(out);
  } catch (err) {
    if (err instanceof StoreError) res.status(err.status).json({ error: err.message, ...(err.payload ? { details: err.payload } : {}) });
    else if ((err as Error).name === 'OpError') res.status(400).json({ error: (err as Error).message });
    else next(err);
  }
};

const MAX_UPLOAD = 100 * 1024 * 1024;

export function mountRoutes(app: Express, store: Store, opts: { distDir: string; rootDir: string }): void {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD, files: 20 },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_MIME.has(file.mimetype)) cb(null, true);
      else cb(new StoreError(`Unsupported file type ${file.mimetype}. Allowed: images (PNG, JPG, GIF, WebP, SVG, AVIF, ICO), videos (MP4, WebM, MOV), fonts and PDF.`, 415));
    },
  });

  const api = express.Router();
  api.use(localOnly);
  api.use(express.json({ limit: '25mb' }));

  api.get('/health', h(() => ({ ok: true, version: '1.0.0' })));

  // ---- projects
  api.get('/projects', h(() => store.listProjects()));
  api.post('/projects', h((req) => {
    const { name, templateId } = req.body || {};
    const project: Project = templateId ? projectFromTemplate(String(templateId), name ? String(name) : undefined) : blankProject(String(name || 'Untitled site').slice(0, 120));
    return store.createProject(project, 'create', templateId ? `Created from template "${TEMPLATES.find((t) => t.id === templateId)?.name}"` : 'Created blank site');
  }));
  api.post('/projects/generate', h((req) => {
    const prompt = String(req.body?.prompt || '').trim();
    if (prompt.length < 3) throw new StoreError('Describe the website you want (at least a few words).');
    const project = generateSite({ prompt, name: req.body?.name || undefined, style: req.body?.style || undefined });
    return store.createProject(project, 'create', `Generated: ${prompt.slice(0, 80)}`);
  }));
  api.post('/projects/import', h((req) => {
    const p = req.body?.project as Project;
    if (!p || !Array.isArray(p.pages)) throw new StoreError('Not a Kep project file');
    return store.createProject({ ...p, id: '' } as Project, 'import', 'Imported project');
  }));
  api.get('/projects/:id', h((req) => store.getProject(req.params.id)));
  api.put('/projects/:id', h((req) => {
    const { project, baseRevision, clientId } = req.body || {};
    if (!project || project.id !== req.params.id) throw new StoreError('Project id mismatch');
    const saved = store.saveProject(project, { source: 'editor', baseRevision, clientId });
    return { revision: saved.revision, updatedAt: saved.updatedAt };
  }));
  api.patch('/projects/:id', h((req) => {
    const p = store.renameProject(req.params.id, String(req.body?.name || ''));
    return { id: p.id, name: p.name, revision: p.revision };
  }));
  api.post('/projects/:id/duplicate', h((req) => store.duplicateProject(req.params.id, req.body?.name)));
  api.delete('/projects/:id', h((req) => {
    store.deleteProject(req.params.id);
    return { ok: true };
  }));

  // ---- live updates
  api.get('/projects/:id/events', (req, res) => {
    if (!store.hasProject(req.params.id)) {
      res.status(404).end();
      return;
    }
    const off = events.subscribe(req.params.id, res);
    req.on('close', off);
  });

  // ---- versions
  api.get('/projects/:id/versions', h((req) => store.listVersions(req.params.id, Number(req.query.limit) || 100)));
  api.post('/projects/:id/versions', h((req) => {
    const p = store.getProject(req.params.id);
    return store.addVersion(p, String(req.body?.label || 'Saved version').slice(0, 120), 'manual');
  }));
  api.get('/projects/:id/versions/:vid', h((req) => store.getVersionData(req.params.id, req.params.vid)));
  api.post('/projects/:id/versions/:vid/restore', h((req) => store.restoreVersion(req.params.id, req.params.vid)));

  // ---- assets
  api.get('/projects/:id/assets', h((req) => ({ assets: store.listAssets(req.params.id), folders: store.listFolders(req.params.id) })));
  api.post('/projects/:id/assets', upload.array('files', 20), h((req) => {
    const files = (req.files as Express.Multer.File[]) || [];
    if (!files.length) throw new StoreError('No files received');
    return files.map((f) => store.addAsset(req.params.id, { originalName: f.originalname, mime: f.mimetype, buffer: f.buffer, folder: req.body?.folder, kind: req.body?.kind || undefined }));
  }));
  api.post('/projects/:id/folders', h((req) => {
    store.addFolder(req.params.id, String(req.body?.path || ''));
    return store.listFolders(req.params.id);
  }));
  api.delete('/projects/:id/folders', h((req) => {
    store.deleteFolder(req.params.id, String(req.query.path || ''));
    return store.listFolders(req.params.id);
  }));
  api.patch('/assets/:id', h((req) => store.updateAsset(req.params.id, req.body || {})));
  api.put('/assets/:id/file', upload.single('file'), h((req) => {
    const f = req.file;
    if (!f) throw new StoreError('No file received');
    return store.replaceAssetFile(req.params.id, { originalName: f.originalname, mime: f.mimetype, buffer: f.buffer });
  }));
  api.delete('/assets/:id', h((req) => store.deleteAsset(req.params.id)));
  api.get('/assets/:id/file', (req, res) => {
    try {
      const a = store.getAsset(req.params.id);
      sendAsset(res, store.assetPath(a), a.mime);
    } catch {
      res.status(404).end();
    }
  });

  // ---- export (server-side ZIP; the editor builds ZIPs in the browser, this is the fallback)
  api.post('/projects/:id/export', h(async (req) => {
    const p = store.getProject(req.params.id);
    const r = await exportProjectZip(store, p, { bundleRemoteImages: req.body?.bundleRemoteImages, bundleFonts: req.body?.bundleFonts });
    return { fileName: r.fileName, url: `/api/exports/${encodeURIComponent(r.fileName)}`, size: r.size, files: r.files, warnings: r.warnings };
  }));
  api.get('/exports/:file', (req, res) => {
    const file = path.basename(req.params.file);
    const p = path.join(store.exportsDir, file);
    if (!file.endsWith('.zip') || !fs.existsSync(p)) {
      res.status(404).end();
      return;
    }
    res.download(p, file);
  });

  // ---- AI assistant (streams NDJSON events)
  api.get('/ai/status', h(() => ({ engine: claudeConfigured() ? 'claude' : 'local', model: claudeConfigured() ? CLAUDE_MODEL : null })));
  api.post('/projects/:id/ai', async (req, res) => {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'Message is required' });
      return;
    }
    if (!store.hasProject(req.params.id)) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
    const emit = (e: AiEvent) => res.write(JSON.stringify(e) + '\n');
    try {
      await runAssistant(store, { projectId: req.params.id, message, history: req.body?.history, pageId: req.body?.pageId, selectedId: req.body?.selectedId, breakpoint: req.body?.breakpoint }, emit);
    } catch (err) {
      emit({ type: 'error', message: (err as Error).message });
    }
    res.end();
  });

  // ---- API tokens & audit (manage Claude/MCP access)
  api.get('/tokens', h(() => store.listTokens()));
  api.post('/tokens', h((req) => {
    const scopes = (req.body?.scopes || ['read', 'write']) as TokenScope[];
    const projects = req.body?.projects === '*' || !Array.isArray(req.body?.projects) || !req.body.projects.length ? '*' : (req.body.projects as string[]);
    return store.createToken({ name: String(req.body?.name || 'Claude Code'), scopes, projects });
  }));
  api.delete('/tokens/:id', h((req) => {
    store.revokeToken(req.params.id);
    return { ok: true };
  }));
  api.get('/audit', h((req) => store.listAudit(Number(req.query.limit) || 100)));
  api.get('/integration', h((req) => ({
    mcpUrl: `${publicBaseUrl(req).replace(':5173', `:${process.env.KEP_PORT || 4000}`)}/mcp`,
    serverUrl: publicBaseUrl(req).replace(':5173', `:${process.env.KEP_PORT || 4000}`),
    stdioScript: path.join(opts.rootDir, 'dist-server', 'mcp-stdio.js'),
    rootDir: opts.rootDir,
    tools: toolJsonSchemas().map((t) => ({ name: t.name, description: t.description, kind: t.kind })),
  })));

  app.use('/api', api);

  // ---- token-authenticated API for the stdio MCP bridge and scripts
  const v1 = express.Router();
  v1.use(express.json({ limit: '8mb' }));
  v1.use(bearerAuth(store));
  v1.get('/whoami', (req, res) => res.json({ name: req.token!.name, scopes: req.token!.scopes, projects: req.token!.projects }));
  v1.get('/tools', (_req, res) => res.json({ tools: toolJsonSchemas() }));
  v1.post('/tools/:name', async (req, res) => {
    const ctx: ToolContext = { store, auth: req.token!, source: 'mcp', baseUrl: publicBaseUrl(req) };
    const result = await runTool(ctx, req.params.name, req.body?.arguments ?? req.body ?? {});
    res.status(result.isError ? 400 : 200).json(result);
  });
  v1.get('/exports/:file', (req, res) => {
    if (!req.token!.scopes.includes('export')) {
      res.status(403).json({ error: 'Token lacks the export permission' });
      return;
    }
    const file = path.basename(req.params.file);
    const p = path.join(store.exportsDir, file);
    if (!fs.existsSync(p)) {
      res.status(404).end();
      return;
    }
    res.download(p, file);
  });
  app.use('/api/v1', v1);

  // ---- live preview of the exported site (same files as the ZIP)
  app.get(/^\/preview\/([a-z0-9]+)(?:\/(.*))?$/, localOnly, (req, res) => {
    const id = req.params[0];
    let file = (req.params[1] || '').replace(/^\/+/, '');
    if (!req.params[1] && !req.path.endsWith('/')) {
      res.redirect(`/preview/${id}/`);
      return;
    }
    if (!file) file = 'index.html';
    let project: Project;
    try {
      project = store.getProject(id);
    } catch {
      res.status(404).send('Project not found');
      return;
    }
    const assets = store.listAssets(id);
    const site = buildSite(project, { mode: 'preview', assets });
    const f = site.files.find((x) => x.path === file) || (!file.includes('.') ? site.files.find((x) => x.path === `${file}.html`) : undefined);
    if (!f) {
      res.status(404).send(`<!doctype html><title>Not found</title><p style="font-family:sans-serif">No file “${file.replace(/[<>&"]/g, '')}” in this site.</p>`);
      return;
    }
    if (f.content != null) {
      const type = f.path.endsWith('.css') ? 'text/css' : f.path.endsWith('.js') ? 'application/javascript' : f.path.endsWith('.txt') ? 'text/plain' : 'text/html';
      res.setHeader('Cache-Control', 'no-store');
      res.type(type).send(f.content);
      return;
    }
    if (f.assetId) {
      const a = assets.find((x) => x.id === f.assetId)!;
      sendAsset(res, store.assetPath(a), a.mime);
      return;
    }
    res.status(404).end();
  });

  // ---- SPA (production build)
  if (fs.existsSync(path.join(opts.distDir, 'index.html'))) {
    app.use(express.static(opts.distDir, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/|mcp|preview\/).*/, localOnly, (_req, res) => res.sendFile(path.join(opts.distDir, 'index.html')));
  }

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof StoreError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    if ((err as any).code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: `File too large (max ${MAX_UPLOAD / 1024 / 1024} MB)` });
      return;
    }
    console.error(err);
    res.status(500).json({ error: err.message || 'Internal error' });
  });
}

function sendAsset(res: Response, file: string, mime: string): void {
  if (!fs.existsSync(file)) {
    res.status(404).end();
    return;
  }
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=300');
  if (mime === 'image/svg+xml') res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:");
  fs.createReadStream(file).pipe(res);
}
