/**
 * Browser-only backend used by the GitHub Pages build. Implements the same
 * interface as the HTTP API client, storing projects, versions and uploaded
 * files in IndexedDB so the whole builder runs without a server.
 */
import type { Asset, AssetKind, Project, ProjectSummary, VersionInfo, VersionSource } from '@shared/types';
import { blankProject, normalizeProject, validateProject } from '@shared/ops';
import { projectFromTemplate, TEMPLATES } from '@shared/templates';
import { generateSite } from '@shared/generator';
import { runLocalAssistant } from '@shared/assistant';
import { deepClone, nowIso, slugify, uid } from '@shared/util';
import { ApiError } from './env';
import { idbAll, idbByProject, idbDelete, idbGet, idbPut } from './idb';
import type { Api, AiStreamEvent } from './api';

interface StoredVersion extends VersionInfo {
  data: string;
}
interface StoredAsset extends Asset {
  blob: Blob;
}
export interface BackupAsset {
  id: string;
  name: string;
  folder: string;
  kind: AssetKind;
  mime: string;
  dataUrl: string;
}

const AUTO_VERSION_MS = 10 * 60 * 1000;
const MAX_AUTO_VERSIONS = 60;
const MAX_FILE = 50 * 1024 * 1024;

// ---------------------------------------------------------------------------
// Object URLs for uploaded files (asset:<id> -> blob:…)
// ---------------------------------------------------------------------------

const urlCache = new Map<string, { url: string; updatedAt: string }>();
const reverse = new Map<string, string>();

function cacheAsset(a: StoredAsset): void {
  const prev = urlCache.get(a.id);
  if (prev && prev.updatedAt === a.updatedAt) return;
  if (prev) {
    URL.revokeObjectURL(prev.url);
    reverse.delete(prev.url);
  }
  const url = URL.createObjectURL(a.blob);
  urlCache.set(a.id, { url, updatedAt: a.updatedAt });
  reverse.set(url, a.id);
}

function uncacheAsset(id: string): void {
  const prev = urlCache.get(id);
  if (!prev) return;
  URL.revokeObjectURL(prev.url);
  reverse.delete(prev.url);
  urlCache.delete(id);
}

export function localAssetUrl(id: string): string {
  return urlCache.get(id)?.url || '';
}

export function localAssetIdFromUrl(url: string): string | undefined {
  return reverse.get(url);
}

function strip(a: StoredAsset): Asset {
  const { blob: _blob, ...rest } = a;
  return rest;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function requireProject(id: string): Promise<Project> {
  const p = await idbGet<Project>('projects', id);
  if (!p) throw new ApiError(`Project "${id}" not found`, 404);
  return normalizeProject(p);
}

function assertValid(p: Project): void {
  const problems = validateProject(p);
  if (problems.length) throw new ApiError(`Invalid project: ${problems.slice(0, 3).join('; ')}`, 422, { problems });
}

async function addVersion(p: Project, label: string, source: VersionSource): Promise<VersionInfo> {
  const data = JSON.stringify(p);
  const v: StoredVersion = { id: uid(), projectId: p.id, revision: p.revision, label: label.slice(0, 200), source, createdAt: nowIso(), size: data.length, data };
  await idbPut('versions', v);
  const all = (await idbByProject<StoredVersion>('versions', p.id)).filter((x) => x.source !== 'manual').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (all.length > MAX_AUTO_VERSIONS) await idbDelete('versions', all.slice(MAX_AUTO_VERSIONS).map((x) => x.id));
  const { data: _d, ...info } = v;
  return info;
}

async function latestVersion(projectId: string): Promise<StoredVersion | undefined> {
  const all = await idbByProject<StoredVersion>('versions', projectId);
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

async function snapshotIfNeeded(p: Project, label: string): Promise<void> {
  const last = await latestVersion(p.id);
  if (!last || last.revision !== p.revision) await addVersion(p, label, 'auto');
}

async function createStored(project: Project, label: string, source: VersionSource = 'create'): Promise<Project> {
  const p = normalizeProject(deepClone(project));
  p.id = uid() + uid();
  const now = nowIso();
  p.createdAt = now;
  p.updatedAt = now;
  p.revision = 1;
  assertValid(p);
  await idbPut('projects', p);
  await addVersion(p, label, source);
  return p;
}

async function writeProject(p: Project): Promise<Project> {
  assertValid(p);
  await idbPut('projects', p);
  return p;
}

function normFolder(f: string): string {
  return String(f || '')
    .split('/')
    .map((s) => s.trim().replace(/[^\w\- ]/g, '').slice(0, 40))
    .filter(Boolean)
    .join('/');
}

async function getFolders(projectId: string): Promise<string[]> {
  return (await idbGet<{ key: string; paths: string[] }>('meta', `folders:${projectId}`))?.paths || [];
}

async function setFolders(projectId: string, paths: string[]): Promise<void> {
  await idbPut('meta', { key: `folders:${projectId}`, paths: [...new Set(paths)].sort() });
}

const ALLOWED = /^(image\/(png|jpeg|gif|webp|svg\+xml|avif|x-icon|vnd\.microsoft\.icon)|video\/(mp4|webm|quicktime)|font\/(woff2?|ttf|otf)|application\/pdf)$/;

function guessKind(mime: string, name: string): AssetKind {
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('font/')) return 'font';
  if (mime === 'application/pdf') return 'document';
  if (/icon/.test(mime)) return 'icon';
  if (/logo/i.test(name)) return 'logo';
  return mime.startsWith('image/') ? 'image' : 'other';
}

async function imageSize(file: Blob): Promise<{ width?: number; height?: number }> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') return {};
  try {
    const bmp = await createImageBitmap(file);
    const out = { width: bmp.width, height: bmp.height };
    bmp.close();
    return out;
  } catch {
    return {};
  }
}

function fileName(name: string, mime: string): string {
  const ext = (/\.[a-z0-9]{1,5}$/i.exec(name)?.[0] || { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif', 'image/svg+xml': '.svg', 'video/mp4': '.mp4' }[mime] || '').toLowerCase();
  return `${slugify(name.replace(/\.[^.]+$/, '')).slice(0, 40) || 'file'}-${uid().slice(0, 5)}${ext}`;
}

async function storeFile(projectId: string, file: Blob, name: string, folder: string, kind?: AssetKind, keepId?: string): Promise<StoredAsset> {
  const mime = file.type || 'application/octet-stream';
  if (!ALLOWED.test(mime)) throw new ApiError(`Unsupported file type ${mime || 'unknown'}. Use images (PNG, JPG, GIF, WebP, SVG, AVIF), videos (MP4, WebM, MOV), fonts or PDF.`, 415);
  if (file.size > MAX_FILE) throw new ApiError(`“${name}” is larger than 50 MB.`, 413);
  const now = nowIso();
  const a: StoredAsset = { id: keepId || uid(), projectId, name: name.slice(0, 120), folder: normFolder(folder), kind: kind || guessKind(mime, name), mime, size: file.size, filename: fileName(name, mime), ...(await imageSize(file)), createdAt: now, updatedAt: now, blob: file };
  await idbPut('assets', a);
  cacheAsset(a);
  if (a.folder) await setFolders(projectId, [...(await getFolders(projectId)), a.folder]);
  return a;
}

export async function getLocalAssetBlob(id: string): Promise<Blob | null> {
  return (await idbGet<StoredAsset>('assets', id))?.blob ?? null;
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export const localApi: Api = {
  listProjects: async () => {
    const all = await idbAll<Project>('projects');
    return all
      .map((p): ProjectSummary => ({ id: p.id, name: p.name, description: p.description, templateId: p.templateId, category: p.category, createdAt: p.createdAt, updatedAt: p.updatedAt, revision: p.revision, pageCount: p.pages.length }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  createProject: async ({ name, templateId }) => {
    const p = templateId ? projectFromTemplate(templateId, name || undefined) : blankProject(String(name || 'Untitled site').slice(0, 120));
    return createStored(p, templateId ? `Created from template “${TEMPLATES.find((t) => t.id === templateId)?.name}”` : 'Created blank site');
  },
  generateProject: async ({ prompt, name, style }) => {
    if (prompt.trim().length < 3) throw new ApiError('Describe the website you want (at least a few words).', 400);
    return createStored(generateSite({ prompt, name, style }), `Generated: ${prompt.slice(0, 80)}`);
  },
  importProject: async (project, assets) => {
    if (!project || !Array.isArray(project.pages)) throw new ApiError('Not a Kep project file', 400);
    const created = await createStored(project, 'Imported project', 'import');
    if (!assets?.length) return created;
    let json = JSON.stringify(created);
    for (const a of assets as BackupAsset[]) {
      const blob = await (await fetch(a.dataUrl)).blob();
      const stored = await storeFile(created.id, new Blob([blob], { type: a.mime }), a.name, a.folder, a.kind);
      json = json.split(`asset:${a.id}`).join(`asset:${stored.id}`);
    }
    const rewritten = JSON.parse(json) as Project;
    rewritten.revision = created.revision + 1;
    return writeProject(rewritten);
  },
  getProject: (id) => requireProject(id),
  saveProject: async (project, baseRevision) => {
    const current = await requireProject(project.id);
    if (baseRevision !== current.revision) throw new ApiError('This project was changed in another tab. Reload to get the latest version.', 409, { revision: current.revision });
    const p = normalizeProject(deepClone(project));
    p.revision = current.revision + 1;
    p.updatedAt = nowIso();
    await writeProject(p);
    const last = await latestVersion(p.id);
    if (!last || Date.now() - Date.parse(last.createdAt) > AUTO_VERSION_MS) await addVersion(p, 'Autosave', 'auto');
    return { revision: p.revision, updatedAt: p.updatedAt };
  },
  renameProject: async (id, name) => {
    if (!name.trim()) throw new ApiError('Name cannot be empty', 400);
    const p = await requireProject(id);
    p.name = name.trim().slice(0, 120);
    p.revision += 1;
    p.updatedAt = nowIso();
    await writeProject(p);
    return { id: p.id, name: p.name };
  },
  duplicateProject: async (id) => {
    const src = await requireProject(id);
    const created = await createStored({ ...src, name: `${src.name} (copy)` }, `Duplicated from “${src.name}”`);
    const assets = await idbByProject<StoredAsset>('assets', id);
    if (!assets.length) return created;
    let json = JSON.stringify(created);
    for (const a of assets) {
      const copy = await storeFile(created.id, a.blob, a.name, a.folder, a.kind);
      json = json.split(`asset:${a.id}`).join(`asset:${copy.id}`);
    }
    await setFolders(created.id, await getFolders(id));
    return writeProject(JSON.parse(json));
  },
  deleteProject: async (id) => {
    const versions = await idbByProject<StoredVersion>('versions', id);
    const assets = await idbByProject<StoredAsset>('assets', id);
    await idbDelete('versions', versions.map((v) => v.id));
    await idbDelete('assets', assets.map((a) => a.id));
    assets.forEach((a) => uncacheAsset(a.id));
    await idbDelete('meta', [`folders:${id}`]);
    await idbDelete('projects', [id]);
    return { ok: true as const };
  },

  listVersions: async (id) => {
    const all = await idbByProject<StoredVersion>('versions', id);
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(({ data: _d, ...v }) => v);
  },
  createVersion: async (id, label) => addVersion(await requireProject(id), label || 'Saved version', 'manual'),
  getVersion: async (id, vid) => {
    const v = await idbGet<StoredVersion>('versions', vid);
    if (!v || v.projectId !== id) throw new ApiError('Version not found', 404);
    return JSON.parse(v.data) as Project;
  },
  restoreVersion: async (id, vid) => {
    const v = await idbGet<StoredVersion>('versions', vid);
    if (!v || v.projectId !== id) throw new ApiError('Version not found', 404);
    const current = await requireProject(id);
    await snapshotIfNeeded(current, 'Before restore');
    const data = normalizeProject(JSON.parse(v.data) as Project);
    data.id = id;
    data.revision = current.revision + 1;
    data.updatedAt = nowIso();
    await writeProject(data);
    await addVersion(data, `Restored “${v.label}” (${new Date(v.createdAt).toLocaleString()})`, 'restore');
    return data;
  },

  listAssets: async (id) => {
    const all = await idbByProject<StoredAsset>('assets', id);
    all.forEach(cacheAsset);
    const folders = [...new Set([...(await getFolders(id)), ...all.map((a) => a.folder).filter(Boolean)])].sort();
    return { assets: all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(strip), folders };
  },
  uploadAssets: async (id, files, folder = '', kind) => {
    await requireProject(id);
    const out: Asset[] = [];
    for (const f of files) out.push(strip(await storeFile(id, f, f.name, folder, (kind as AssetKind) || undefined)));
    return out;
  },
  updateAsset: async (assetId, changes) => {
    const a = await idbGet<StoredAsset>('assets', assetId);
    if (!a) throw new ApiError('Asset not found', 404);
    if (changes.name?.trim()) a.name = changes.name.trim().slice(0, 120);
    if (changes.folder !== undefined) a.folder = normFolder(changes.folder);
    if (changes.kind) a.kind = changes.kind;
    a.updatedAt = a.updatedAt; // keep object URL stable
    await idbPut('assets', a);
    if (a.folder) await setFolders(a.projectId, [...(await getFolders(a.projectId)), a.folder]);
    return strip(a);
  },
  replaceAsset: async (assetId, file) => {
    const a = await idbGet<StoredAsset>('assets', assetId);
    if (!a) throw new ApiError('Asset not found', 404);
    const stored = await storeFile(a.projectId, file, a.name, a.folder, a.kind, a.id);
    return strip({ ...stored, createdAt: a.createdAt });
  },
  deleteAsset: async (assetId) => {
    const a = await idbGet<StoredAsset>('assets', assetId);
    if (!a) throw new ApiError('Asset not found', 404);
    const p = await idbGet<Project>('projects', a.projectId);
    const usages = p ? JSON.stringify(p).split(`asset:${assetId}`).length - 1 : 0;
    await idbDelete('assets', [assetId]);
    uncacheAsset(assetId);
    return { usages };
  },
  addFolder: async (id, path) => {
    const f = normFolder(path);
    const next = f ? [...(await getFolders(id)), f] : await getFolders(id);
    await setFolders(id, next);
    return [...new Set(next)].sort();
  },
  deleteFolder: async (id, path) => {
    const f = normFolder(path);
    const next = (await getFolders(id)).filter((x) => x !== f && !x.startsWith(`${f}/`));
    await setFolders(id, next);
    for (const a of await idbByProject<StoredAsset>('assets', id)) {
      if (a.folder === f || a.folder.startsWith(`${f}/`)) await idbPut('assets', { ...a, folder: '' });
    }
    return next;
  },

  serverExport: async () => {
    throw new ApiError('Server export is only available in the self-hosted version. Use “Download ZIP”.', 400);
  },
  aiStatus: async () => ({ engine: 'local' as const, model: null }),
  listTokens: async () => [],
  createToken: async () => {
    throw new ApiError('API tokens and the Claude Code (MCP) connection need the self-hosted Kep server.', 400);
  },
  revokeToken: async () => ({ ok: true as const }),
  audit: async () => [],
  integration: async () => {
    throw new ApiError('Not available in the browser version', 400);
  },
};

/** The built-in AI assistant, run entirely in the browser. */
export async function* streamLocalAi(projectId: string, body: { message: string; pageId?: string; selectedId?: string | null }): AsyncGenerator<AiStreamEvent> {
  yield { type: 'status', message: 'Thinking…' };
  const original = await requireProject(projectId);
  const working = deepClone(original);
  const before = JSON.stringify(working);
  const res = runLocalAssistant(working, { message: body.message, pageId: body.pageId, selectedId: body.selectedId });
  const changed = JSON.stringify(working) !== before;
  let revision = original.revision;
  let pageId = res.pageId;
  if (changed) {
    await snapshotIfNeeded(original, 'Before AI changes');
    working.revision = original.revision + 1;
    working.updatedAt = nowIso();
    await writeProject(working);
    await addVersion(working, `AI: ${body.message.slice(0, 80)}`, 'ai');
    revision = working.revision;
    if (!pageId) pageId = working.pages.find((p) => !original.pages.some((o) => o.id === p.id))?.id;
  }
  yield { type: 'done', reply: res.reply, changes: changed ? (res.changes.length ? res.changes : ['Edited project']) : [], revision, pageId, selectId: res.selectId, engine: 'local' };
}
