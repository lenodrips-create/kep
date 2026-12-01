import type { ApiTokenInfo, Asset, AuditEntry, Project, ProjectSummary, TokenScope, VersionInfo } from '@shared/types';

import { ApiError, STATIC } from './env';
import { localApi, localAssetUrl, localAssetIdFromUrl, streamLocalAi } from './localApi';

export { ApiError, STATIC };

async function request<T>(method: string, url: string, body?: unknown, init: RequestInit = {}): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(url, {
    method,
    headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? (isForm ? (body as FormData) : JSON.stringify(body)) : undefined,
    ...init,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data?.details);
  return data as T;
}

const httpApi = {
  listProjects: () => request<ProjectSummary[]>('GET', '/api/projects'),
  createProject: (body: { name?: string; templateId?: string }) => request<Project>('POST', '/api/projects', body),
  generateProject: (body: { prompt: string; name?: string; style?: string }) => request<Project>('POST', '/api/projects/generate', body),
  importProject: (project: Project, _assets?: unknown[]) => request<Project>('POST', '/api/projects/import', { project }),
  getProject: (id: string) => request<Project>('GET', `/api/projects/${id}`),
  saveProject: (project: Project, baseRevision: number, clientId: string) => request<{ revision: number; updatedAt: string }>('PUT', `/api/projects/${project.id}`, { project, baseRevision, clientId }),
  renameProject: (id: string, name: string) => request<{ id: string; name: string }>('PATCH', `/api/projects/${id}`, { name }),
  duplicateProject: (id: string) => request<Project>('POST', `/api/projects/${id}/duplicate`, {}),
  deleteProject: (id: string) => request<{ ok: true }>('DELETE', `/api/projects/${id}`),

  listVersions: (id: string) => request<VersionInfo[]>('GET', `/api/projects/${id}/versions`),
  createVersion: (id: string, label: string) => request<VersionInfo>('POST', `/api/projects/${id}/versions`, { label }),
  getVersion: (id: string, vid: string) => request<Project>('GET', `/api/projects/${id}/versions/${vid}`),
  restoreVersion: (id: string, vid: string) => request<Project>('POST', `/api/projects/${id}/versions/${vid}/restore`, {}),

  listAssets: (id: string) => request<{ assets: Asset[]; folders: string[] }>('GET', `/api/projects/${id}/assets`),
  uploadAssets: (id: string, files: File[], folder = '', kind?: string) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    fd.append('folder', folder);
    if (kind) fd.append('kind', kind);
    return request<Asset[]>('POST', `/api/projects/${id}/assets`, fd);
  },
  updateAsset: (assetId: string, changes: Partial<Pick<Asset, 'name' | 'folder' | 'kind'>>) => request<Asset>('PATCH', `/api/assets/${assetId}`, changes),
  replaceAsset: (assetId: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<Asset>('PUT', `/api/assets/${assetId}/file`, fd);
  },
  deleteAsset: (assetId: string) => request<{ usages: number }>('DELETE', `/api/assets/${assetId}`),
  addFolder: (id: string, path: string) => request<string[]>('POST', `/api/projects/${id}/folders`, { path }),
  deleteFolder: (id: string, path: string) => request<string[]>('DELETE', `/api/projects/${id}/folders?path=${encodeURIComponent(path)}`),

  serverExport: (id: string) => request<{ fileName: string; url: string; size: number; warnings: string[] }>('POST', `/api/projects/${id}/export`, {}),

  aiStatus: () => request<{ engine: 'claude' | 'local'; model: string | null }>('GET', '/api/ai/status'),

  listTokens: () => request<ApiTokenInfo[]>('GET', '/api/tokens'),
  createToken: (body: { name: string; scopes: TokenScope[]; projects: string[] | '*' }) => request<{ token: string; info: ApiTokenInfo }>('POST', '/api/tokens', body),
  revokeToken: (id: string) => request<{ ok: true }>('DELETE', `/api/tokens/${id}`),
  audit: () => request<AuditEntry[]>('GET', '/api/audit'),
  integration: () => request<{ mcpUrl: string; serverUrl: string; stdioScript: string; rootDir: string; tools: { name: string; description: string; kind: string }[] }>('GET', '/api/integration'),
};

export type Api = typeof httpApi;

/** In the GitHub Pages build every call is served from IndexedDB in the browser. */
export const api: Api = STATIC ? localApi : httpApi;

export function assetUrl(id: string, version?: string): string {
  if (STATIC) return localAssetUrl(id);
  return `/api/assets/${id}/file${version ? `?v=${encodeURIComponent(version)}` : ''}`;
}

/** Map a rendered asset URL back to its asset id (used by the HTML importer). */
export function assetIdFromUrl(url: string): string | null {
  if (STATIC) return localAssetIdFromUrl(url) ?? null;
  return /\/api\/assets\/([a-z0-9]+)\/file/.exec(url)?.[1] ?? null;
}

export interface AiStreamEvent {
  type: 'status' | 'tool' | 'text' | 'done' | 'error';
  message?: string;
  tool?: string;
  ok?: boolean;
  reply?: string;
  changes?: string[];
  revision?: number;
  pageId?: string;
  selectId?: string;
  engine?: 'claude' | 'local';
}

/** POST to the AI endpoint and yield NDJSON events as they arrive. */
export async function* streamAi(projectId: string, body: Record<string, unknown>, signal?: AbortSignal): AsyncGenerator<AiStreamEvent> {
  if (STATIC) {
    yield* streamLocalAi(projectId, body as any);
    return;
  }
  const res = await fetch(`/api/projects/${projectId}/ai`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(data.error || 'AI request failed', res.status);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (line) yield JSON.parse(line) as AiStreamEvent;
    }
  }
  if (buf.trim()) yield JSON.parse(buf) as AiStreamEvent;
}
