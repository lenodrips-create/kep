/**
 * Persistence layer: projects, version history, assets and API tokens in SQLite,
 * uploaded files on disk.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import type { DB } from './db';
import type { ApiTokenInfo, Asset, AssetKind, AuditEntry, Project, ProjectSummary, TokenScope, VersionInfo, VersionSource } from '../shared/types';
import { normalizeProject, validateProject } from '../shared/ops';
import { deepClone, longId, nowIso, slugify, uid } from '../shared/util';
import { events } from './events';

export class StoreError extends Error {
  constructor(message: string, public status = 400, public payload?: unknown) {
    super(message);
  }
}

const AUTO_VERSION_INTERVAL_MS = 10 * 60 * 1000;
const MAX_AUTO_VERSIONS = 300;

export interface SaveOptions {
  source: VersionSource | 'editor';
  label?: string;
  baseRevision?: number;
  clientId?: string;
  /** Force a version snapshot of the new state. */
  snapshot?: boolean;
}

export class Store {
  readonly uploadsDir: string;
  readonly exportsDir: string;

  constructor(private db: DB, dataDir: string) {
    this.uploadsDir = path.join(dataDir, 'uploads');
    this.exportsDir = path.join(dataDir, 'exports');
    fs.mkdirSync(this.uploadsDir, { recursive: true });
    fs.mkdirSync(this.exportsDir, { recursive: true });
  }

  // ------------------------------------------------------------------ projects

  listProjects(): ProjectSummary[] {
    const rows = this.db.prepare('SELECT id, data, revision, created_at, updated_at FROM projects ORDER BY updated_at DESC').all() as any[];
    return rows.map((r) => {
      const p = JSON.parse(r.data) as Project;
      return { id: r.id, name: p.name, description: p.description, templateId: p.templateId, category: p.category, createdAt: r.created_at, updatedAt: r.updated_at, revision: r.revision, pageCount: p.pages.length };
    });
  }

  hasProject(id: string): boolean {
    return !!this.db.prepare('SELECT 1 FROM projects WHERE id = ?').get(id);
  }

  getProject(id: string): Project {
    const row = this.db.prepare('SELECT data, revision, updated_at FROM projects WHERE id = ?').get(id) as any;
    if (!row) throw new StoreError(`Project "${id}" not found`, 404);
    const p = JSON.parse(row.data) as Project;
    p.revision = row.revision;
    p.updatedAt = row.updated_at;
    return normalizeProject(p);
  }

  createProject(project: Project, source: VersionSource = 'create', label = 'Project created'): Project {
    const p = normalizeProject(deepClone(project));
    if (!p.id || this.hasProject(p.id)) p.id = uid() + uid();
    const problems = validateProject(p);
    if (problems.length) throw new StoreError(`Invalid project: ${problems.slice(0, 5).join('; ')}`);
    const now = nowIso();
    p.createdAt = now;
    p.updatedAt = now;
    p.revision = 1;
    this.db.prepare('INSERT INTO projects (id, name, data, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(p.id, p.name, JSON.stringify(p), 1, now, now);
    this.addVersion(p, label, source);
    return p;
  }

  /** Save a project. With baseRevision, rejects stale writes with 409. */
  saveProject(project: Project, opts: SaveOptions): Project {
    const current = this.db.prepare('SELECT revision FROM projects WHERE id = ?').get(project.id) as any;
    if (!current) throw new StoreError(`Project "${project.id}" not found`, 404);
    if (opts.baseRevision != null && opts.baseRevision !== current.revision) {
      throw new StoreError('This project was changed elsewhere (for example by Claude). Reload to get the latest version.', 409, { revision: current.revision });
    }
    const p = normalizeProject(deepClone(project));
    const problems = validateProject(p);
    if (problems.length) throw new StoreError(`Invalid project: ${problems.slice(0, 5).join('; ')}`, 422, { problems });
    p.revision = current.revision + 1;
    p.updatedAt = nowIso();
    this.db.prepare('UPDATE projects SET name = ?, data = ?, revision = ?, updated_at = ? WHERE id = ?').run(p.name, JSON.stringify(p), p.revision, p.updatedAt, p.id);

    if (opts.snapshot || opts.source === 'manual') {
      this.addVersion(p, opts.label || 'Saved version', opts.source === 'editor' ? 'manual' : (opts.source as VersionSource));
    } else if (opts.source === 'editor') {
      const last = this.db.prepare("SELECT created_at FROM versions WHERE project_id = ? ORDER BY created_at DESC LIMIT 1").get(p.id) as any;
      if (!last || Date.now() - Date.parse(last.created_at) > AUTO_VERSION_INTERVAL_MS) this.addVersion(p, 'Autosave', 'auto');
    } else {
      this.addVersion(p, opts.label || 'Change', opts.source as VersionSource);
    }
    events.emit({ type: 'project.updated', projectId: p.id, revision: p.revision, source: opts.source, label: opts.label, clientId: opts.clientId });
    return p;
  }

  /** Ensure the current saved state is captured as a version (used before AI/MCP edits). */
  snapshotIfNeeded(projectId: string, label: string, source: VersionSource): void {
    const p = this.getProject(projectId);
    const last = this.db.prepare('SELECT revision FROM versions WHERE project_id = ? ORDER BY created_at DESC LIMIT 1').get(projectId) as any;
    if (!last || last.revision !== p.revision) this.addVersion(p, label, source);
  }

  renameProject(id: string, name: string): Project {
    const p = this.getProject(id);
    if (!name.trim()) throw new StoreError('Name cannot be empty');
    p.name = name.trim().slice(0, 120);
    return this.saveProject(p, { source: 'manual', label: `Renamed to "${p.name}"` });
  }

  deleteProject(id: string): void {
    if (!this.hasProject(id)) throw new StoreError('Project not found', 404);
    this.db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    fs.rmSync(path.join(this.uploadsDir, id), { recursive: true, force: true });
    events.emit({ type: 'project.deleted', projectId: id });
  }

  duplicateProject(id: string, name?: string): Project {
    const src = this.getProject(id);
    const copy = deepClone(src);
    copy.id = uid() + uid();
    copy.name = name || `${src.name} (copy)`;
    // Copy assets with new ids and rewrite references.
    const idMap = new Map<string, string>();
    const assets = this.listAssets(id);
    fs.mkdirSync(path.join(this.uploadsDir, copy.id), { recursive: true });
    const created = this.createProject({ ...copy, pages: copy.pages }, 'create', `Duplicated from "${src.name}"`);
    for (const a of assets) {
      const newId = uid();
      idMap.set(a.id, newId);
      const from = this.assetPath(a);
      const to = path.join(this.uploadsDir, created.id, a.filename);
      if (fs.existsSync(from)) fs.copyFileSync(from, to);
      this.db.prepare('INSERT INTO assets (id, project_id, name, folder, kind, mime, size, filename, width, height, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(newId, created.id, a.name, a.folder, a.kind, a.mime, a.size, a.filename, a.width ?? null, a.height ?? null, nowIso(), nowIso());
    }
    for (const f of this.listFolders(id)) this.addFolder(created.id, f);
    if (idMap.size) {
      const json = JSON.stringify(created).replace(/asset:([a-z0-9]+)/g, (m, aid) => (idMap.has(aid) ? `asset:${idMap.get(aid)}` : m));
      const rewritten = JSON.parse(json) as Project;
      return this.saveProject(rewritten, { source: 'create', label: 'Linked duplicated assets' });
    }
    return created;
  }

  // ------------------------------------------------------------------ versions

  addVersion(project: Project, label: string, source: VersionSource): VersionInfo {
    const json = JSON.stringify(project);
    const data = zlib.gzipSync(json);
    const v: VersionInfo = { id: uid(), projectId: project.id, revision: project.revision, label: label.slice(0, 200), source, createdAt: nowIso(), size: json.length };
    this.db.prepare('INSERT INTO versions (id, project_id, revision, label, source, data, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(v.id, v.projectId, v.revision, v.label, v.source, data, v.size, v.createdAt);
    this.pruneVersions(project.id);
    events.emit({ type: 'versions.updated', projectId: project.id });
    return v;
  }

  private pruneVersions(projectId: string): void {
    const rows = this.db.prepare("SELECT id FROM versions WHERE project_id = ? AND source != 'manual' ORDER BY created_at DESC").all(projectId) as any[];
    if (rows.length <= MAX_AUTO_VERSIONS) return;
    const del = this.db.prepare('DELETE FROM versions WHERE id = ?');
    for (const r of rows.slice(MAX_AUTO_VERSIONS)) del.run(r.id);
  }

  listVersions(projectId: string, limit = 100): VersionInfo[] {
    const rows = this.db.prepare('SELECT id, project_id, revision, label, source, size, created_at FROM versions WHERE project_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?').all(projectId, limit) as any[];
    return rows.map((r) => ({ id: r.id, projectId: r.project_id, revision: r.revision, label: r.label, source: r.source, size: r.size, createdAt: r.created_at }));
  }

  getVersionData(projectId: string, versionId: string): Project {
    const row = this.db.prepare('SELECT data FROM versions WHERE id = ? AND project_id = ?').get(versionId, projectId) as any;
    if (!row) throw new StoreError('Version not found', 404);
    return JSON.parse(zlib.gunzipSync(Buffer.from(row.data)).toString('utf8')) as Project;
  }

  restoreVersion(projectId: string, versionId: string, source: VersionSource = 'restore'): Project {
    const versions = this.listVersions(projectId, 1000);
    const v = versions.find((x) => x.id === versionId);
    if (!v) throw new StoreError('Version not found', 404);
    this.snapshotIfNeeded(projectId, 'Before restore', 'auto');
    const data = this.getVersionData(projectId, versionId);
    const current = this.getProject(projectId);
    data.id = projectId;
    data.revision = current.revision;
    return this.saveProject(data, { source, label: `Restored "${v.label}" (${new Date(v.createdAt).toLocaleString('en-US')})`, snapshot: true });
  }

  // ------------------------------------------------------------------ assets

  assetPath(a: Pick<Asset, 'projectId' | 'filename'>): string {
    return path.join(this.uploadsDir, a.projectId, a.filename);
  }

  listAssets(projectId: string): Asset[] {
    const rows = this.db.prepare('SELECT * FROM assets WHERE project_id = ? ORDER BY created_at DESC').all(projectId) as any[];
    return rows.map(rowToAsset);
  }

  getAsset(id: string): Asset {
    const row = this.db.prepare('SELECT * FROM assets WHERE id = ?').get(id) as any;
    if (!row) throw new StoreError('Asset not found', 404);
    return rowToAsset(row);
  }

  addAsset(projectId: string, file: { originalName: string; mime: string; buffer: Buffer; folder?: string; kind?: AssetKind }): Asset {
    if (!this.hasProject(projectId)) throw new StoreError('Project not found', 404);
    const ext = safeExt(file.originalName, file.mime);
    const base = slugify(file.originalName.replace(/\.[^.]+$/, '')).slice(0, 40) || 'file';
    const filename = `${base}-${uid().slice(0, 5)}${ext}`;
    const dir = path.join(this.uploadsDir, projectId);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, filename), file.buffer);
    const dims = imageSize(file.buffer);
    const kind: AssetKind = file.kind || guessKind(file.mime, file.originalName);
    const now = nowIso();
    const a: Asset = { id: uid(), projectId, name: file.originalName.slice(0, 120), folder: normFolder(file.folder || ''), kind, mime: file.mime, size: file.buffer.length, filename, width: dims?.width, height: dims?.height, createdAt: now, updatedAt: now };
    this.db.prepare('INSERT INTO assets (id, project_id, name, folder, kind, mime, size, filename, width, height, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(a.id, projectId, a.name, a.folder, a.kind, a.mime, a.size, a.filename, a.width ?? null, a.height ?? null, now, now);
    if (a.folder) this.addFolder(projectId, a.folder);
    events.emit({ type: 'assets.updated', projectId });
    return a;
  }

  updateAsset(id: string, changes: { name?: string; folder?: string; kind?: AssetKind }): Asset {
    const a = this.getAsset(id);
    const name = changes.name?.trim() ? changes.name.trim().slice(0, 120) : a.name;
    const folder = changes.folder !== undefined ? normFolder(changes.folder) : a.folder;
    const kind = changes.kind || a.kind;
    this.db.prepare('UPDATE assets SET name = ?, folder = ?, kind = ?, updated_at = ? WHERE id = ?').run(name, folder, kind, nowIso(), id);
    if (folder) this.addFolder(a.projectId, folder);
    events.emit({ type: 'assets.updated', projectId: a.projectId });
    return this.getAsset(id);
  }

  /** Replace an asset's file in place: every element that uses it updates automatically. */
  replaceAssetFile(id: string, file: { originalName: string; mime: string; buffer: Buffer }): Asset {
    const a = this.getAsset(id);
    const ext = safeExt(file.originalName, file.mime);
    const filename = `${a.filename.replace(/-[a-z0-9]{5}\.[^.]+$/, '').replace(/\.[^.]+$/, '')}-${uid().slice(0, 5)}${ext}`;
    fs.writeFileSync(path.join(this.uploadsDir, a.projectId, filename), file.buffer);
    fs.rmSync(this.assetPath(a), { force: true });
    const dims = imageSize(file.buffer);
    this.db.prepare('UPDATE assets SET filename = ?, mime = ?, size = ?, width = ?, height = ?, updated_at = ? WHERE id = ?').run(filename, file.mime, file.buffer.length, dims?.width ?? null, dims?.height ?? null, nowIso(), id);
    events.emit({ type: 'assets.updated', projectId: a.projectId });
    return this.getAsset(id);
  }

  deleteAsset(id: string): { asset: Asset; usages: number } {
    const a = this.getAsset(id);
    const usages = this.assetUsages(a.projectId, id);
    this.db.prepare('DELETE FROM assets WHERE id = ?').run(id);
    fs.rmSync(this.assetPath(a), { force: true });
    events.emit({ type: 'assets.updated', projectId: a.projectId });
    return { asset: a, usages };
  }

  assetUsages(projectId: string, assetId: string): number {
    const p = this.getProject(projectId);
    const json = JSON.stringify(p);
    return json.split(`asset:${assetId}`).length - 1;
  }

  listFolders(projectId: string): string[] {
    const explicit = (this.db.prepare('SELECT path FROM asset_folders WHERE project_id = ? ORDER BY path').all(projectId) as any[]).map((r) => r.path as string);
    const fromAssets = (this.db.prepare("SELECT DISTINCT folder FROM assets WHERE project_id = ? AND folder != ''").all(projectId) as any[]).map((r) => r.folder as string);
    return [...new Set([...explicit, ...fromAssets])].sort();
  }

  addFolder(projectId: string, folder: string): void {
    const f = normFolder(folder);
    if (!f) return;
    this.db.prepare('INSERT OR IGNORE INTO asset_folders (project_id, path) VALUES (?, ?)').run(projectId, f);
  }

  deleteFolder(projectId: string, folder: string): void {
    const f = normFolder(folder);
    this.db.prepare('DELETE FROM asset_folders WHERE project_id = ? AND (path = ? OR path LIKE ?)').run(projectId, f, `${f}/%`);
    this.db.prepare("UPDATE assets SET folder = '' WHERE project_id = ? AND (folder = ? OR folder LIKE ?)").run(projectId, f, `${f}/%`);
    events.emit({ type: 'assets.updated', projectId });
  }

  // ------------------------------------------------------------------ tokens & audit

  createToken(input: { name: string; scopes: TokenScope[]; projects: string[] | '*' }): { token: string; info: ApiTokenInfo } {
    const valid: TokenScope[] = ['read', 'write', 'delete', 'export'];
    const scopes = [...new Set(input.scopes.filter((s) => valid.includes(s)))];
    if (!scopes.length) throw new StoreError('Select at least one permission');
    if (!scopes.includes('read')) scopes.unshift('read');
    const raw = `kep_${crypto.randomBytes(24).toString('base64url')}`;
    const info: ApiTokenInfo = { id: uid(), name: input.name.trim().slice(0, 80) || 'Claude', prefix: raw.slice(0, 10), scopes, projects: input.projects, createdAt: nowIso() };
    this.db.prepare('INSERT INTO tokens (id, name, prefix, hash, scopes, projects, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(info.id, info.name, info.prefix, hashToken(raw), JSON.stringify(scopes), JSON.stringify(input.projects), info.createdAt);
    return { token: raw, info };
  }

  listTokens(): ApiTokenInfo[] {
    const rows = this.db.prepare('SELECT * FROM tokens WHERE revoked_at IS NULL ORDER BY created_at DESC').all() as any[];
    return rows.map(rowToToken);
  }

  verifyToken(raw: string): ApiTokenInfo | null {
    if (!raw || !raw.startsWith('kep_')) return null;
    const row = this.db.prepare('SELECT * FROM tokens WHERE hash = ? AND revoked_at IS NULL').get(hashToken(raw)) as any;
    if (!row) return null;
    this.db.prepare('UPDATE tokens SET last_used_at = ? WHERE id = ?').run(nowIso(), row.id);
    return rowToToken(row);
  }

  revokeToken(id: string): void {
    this.db.prepare('UPDATE tokens SET revoked_at = ? WHERE id = ?').run(nowIso(), id);
  }

  audit(entry: Omit<AuditEntry, 'id' | 'createdAt'>): void {
    this.db.prepare('INSERT INTO audit (id, token_name, project_id, tool, summary, ok, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(longId(), entry.tokenName, entry.projectId ?? null, entry.tool, entry.summary.slice(0, 500), entry.ok ? 1 : 0, nowIso());
    this.db.prepare('DELETE FROM audit WHERE id IN (SELECT id FROM audit ORDER BY created_at DESC LIMIT -1 OFFSET 2000)').run();
  }

  listAudit(limit = 100): AuditEntry[] {
    const rows = this.db.prepare('SELECT * FROM audit ORDER BY created_at DESC LIMIT ?').all(limit) as any[];
    return rows.map((r) => ({ id: r.id, tokenName: r.token_name, projectId: r.project_id ?? undefined, tool: r.tool, summary: r.summary, ok: !!r.ok, createdAt: r.created_at }));
  }
}

// ---------------------------------------------------------------------------

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function rowToToken(r: any): ApiTokenInfo {
  return { id: r.id, name: r.name, prefix: r.prefix, scopes: JSON.parse(r.scopes), projects: JSON.parse(r.projects), createdAt: r.created_at, lastUsedAt: r.last_used_at ?? undefined };
}

function rowToAsset(r: any): Asset {
  return { id: r.id, projectId: r.project_id, name: r.name, folder: r.folder, kind: r.kind, mime: r.mime, size: r.size, filename: r.filename, width: r.width ?? undefined, height: r.height ?? undefined, createdAt: r.created_at, updatedAt: r.updated_at };
}

function normFolder(f: string): string {
  return f
    .split('/')
    .map((s) => s.trim().replace(/[^\w\- ]/g, '').slice(0, 40))
    .filter(Boolean)
    .join('/');
}

const MIME_EXT: Record<string, string> = {
  'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif', 'image/webp': '.webp', 'image/svg+xml': '.svg', 'image/avif': '.avif',
  'image/x-icon': '.ico', 'image/vnd.microsoft.icon': '.ico', 'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov',
  'font/woff2': '.woff2', 'font/woff': '.woff', 'font/ttf': '.ttf', 'font/otf': '.otf', 'application/pdf': '.pdf',
};

export const ALLOWED_MIME = new Set(Object.keys(MIME_EXT));

function safeExt(name: string, mime: string): string {
  return MIME_EXT[mime] || (path.extname(name).toLowerCase().match(/^\.[a-z0-9]{1,5}$/)?.[0] ?? '');
}

function guessKind(mime: string, name: string): AssetKind {
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('font/')) return 'font';
  if (mime === 'application/pdf') return 'document';
  if (mime === 'image/x-icon' || mime === 'image/vnd.microsoft.icon') return 'icon';
  if (/logo/i.test(name)) return 'logo';
  if (mime.startsWith('image/')) return 'image';
  return 'other';
}

/** Read width/height from PNG, JPEG, GIF and WebP headers. */
export function imageSize(buf: Buffer): { width: number; height: number } | null {
  try {
    if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    if (buf.length > 10 && buf.toString('ascii', 0, 3) === 'GIF') return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    if (buf.length > 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
      const chunk = buf.toString('ascii', 12, 16);
      if (chunk === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      if (chunk === 'VP8L') {
        const b = buf.readUInt32LE(21);
        return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
      }
      if (chunk === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    }
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xff) return null;
        const marker = buf[i + 1];
        const len = buf.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        i += 2 + len;
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}

/** Collect asset ids referenced anywhere in a project. */
export function referencedAssetIds(project: Project): Set<string> {
  const ids = new Set<string>();
  const json = JSON.stringify(project);
  for (const m of json.matchAll(/asset:([a-z0-9]+)/g)) ids.add(m[1]);
  return ids;
}
