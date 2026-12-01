import fs from 'node:fs';
import path from 'node:path';
import type { Project } from '../shared/types';
import { exportSiteZip } from '../shared/zip';
import { slugify } from '../shared/util';
import type { Store } from './store';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

async function fetchWithTimeout(url: string, ms = 15000): Promise<Response | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': UA } });
    return res.ok ? res : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

export async function exportProjectZip(store: Store, project: Project, opts: { bundleRemoteImages?: boolean; bundleFonts?: boolean } = {}) {
  const assets = store.listAssets(project.id);
  const result = await exportSiteZip(project, assets, {
    bundleRemoteImages: opts.bundleRemoteImages,
    bundleFonts: opts.bundleFonts,
    fetchAsset: async (a) => {
      const p = store.assetPath(a);
      return fs.existsSync(p) ? new Uint8Array(fs.readFileSync(p)) : null;
    },
    fetchBinary: async (url) => {
      const res = await fetchWithTimeout(url);
      if (!res) return null;
      const buf = new Uint8Array(await res.arrayBuffer());
      return buf.length > 25 * 1024 * 1024 ? null : buf;
    },
    fetchText: async (url) => {
      const res = await fetchWithTimeout(url);
      return res ? res.text() : null;
    },
  });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `${slugify(project.settings.siteName || project.name)}-${stamp}.zip`;
  const filePath = path.join(store.exportsDir, fileName);
  fs.writeFileSync(filePath, result.zip);
  // keep the 30 most recent exports
  const all = fs.readdirSync(store.exportsDir).filter((f) => f.endsWith('.zip')).map((f) => ({ f, t: fs.statSync(path.join(store.exportsDir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
  for (const old of all.slice(30)) fs.rmSync(path.join(store.exportsDir, old.f), { force: true });
  return { fileName, path: filePath, size: result.zip.length, files: result.files, warnings: result.warnings };
}
