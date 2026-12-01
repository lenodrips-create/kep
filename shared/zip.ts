/**
 * ZIP export engine. Runs in the browser (download button) and in Node (MCP
 * export_website). Produces a self-contained static site: HTML pages, css/,
 * js/, assets/ (uploads, bundled remote images and fonts) and README.txt.
 */
import JSZip from 'jszip';
import type { Asset, Project } from './types';
import { buildSite, collectFontFamilies, type SiteFile } from './site';
import { googleFontsUrl } from './theme';
import { slugify } from './util';

export interface ExportOptions {
  /** Download remote images (e.g. template photos) into assets/images. */
  bundleRemoteImages?: boolean;
  /** Download Google Fonts into assets/fonts so the site works offline. */
  bundleFonts?: boolean;
  /** Fetch an uploaded asset's bytes. */
  fetchAsset: (asset: Asset) => Promise<Uint8Array | null>;
  /** Fetch a remote URL (binary). Return null on failure. */
  fetchBinary: (url: string) => Promise<Uint8Array | null>;
  /** Fetch a remote URL as text (font CSS). Return null on failure. */
  fetchText: (url: string) => Promise<string | null>;
  onProgress?: (message: string, fraction: number) => void;
}

export interface ExportResult {
  zip: Uint8Array;
  fileName: string;
  files: { path: string; size: number }[];
  warnings: string[];
}

function extFromUrl(url: string): string {
  const clean = url.split('?')[0].split('#')[0];
  const m = /\.(png|jpe?g|gif|webp|avif|svg)$/i.exec(clean);
  if (m) return '.' + m[1].toLowerCase().replace('jpeg', 'jpg');
  const fm = /[?&]fm=(png|jpg|webp|avif)/i.exec(url);
  return fm ? '.' + fm[1].toLowerCase() : '.jpg';
}

function remoteFileName(url: string, i: number): string {
  const u = url.split('?')[0];
  const last = u.split('/').filter(Boolean).pop() || 'image';
  const base = slugify(last.replace(/\.[a-z0-9]+$/i, '')).slice(0, 48) || 'image';
  return `assets/images/${base}-${i + 1}${extFromUrl(url)}`;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

/** Download Google Fonts (latin subsets) and return a local fonts.css plus the font files. */
async function bundleGoogleFonts(project: Project, opts: ExportOptions): Promise<{ css: string; files: { path: string; data: Uint8Array }[] } | null> {
  const url = googleFontsUrl(collectFontFamilies(project));
  if (!url) return null;
  const css = await opts.fetchText(url);
  if (!css || !css.includes('@font-face')) return null;
  const blocks = css.split(/(?=\/\*\s*[\w-]+\s*\*\/)/).filter((b) => /\/\*\s*(latin|latin-ext)\s*\*\//.test(b) || !/\/\*/.test(b));
  const files: { path: string; data: Uint8Array }[] = [];
  let out = '/* Fonts bundled from Google Fonts (SIL Open Font License). */\n';
  let i = 0;
  for (const block of blocks) {
    const m = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/.exec(block);
    if (!m) continue;
    const family = /font-family:\s*'([^']+)'/.exec(block)?.[1] || 'font';
    const weight = /font-weight:\s*(\d+)/.exec(block)?.[1] || '400';
    const ext = /\.(woff2|woff|ttf)/.exec(m[1])?.[1] || 'woff2';
    const name = `${slugify(family)}-${weight}-${i++}.${ext}`;
    const data = await opts.fetchBinary(m[1]);
    if (!data) return null;
    files.push({ path: `assets/fonts/${name}`, data });
    out += block.replace(m[1], `../assets/fonts/${name}`).trim() + '\n';
  }
  if (!files.length) return null;
  return { css: out, files };
}

export async function exportSiteZip(project: Project, assets: Asset[], opts: ExportOptions): Promise<ExportResult> {
  const warnings: string[] = [];
  const progress = opts.onProgress || (() => {});
  progress('Collecting assets', 0.05);

  // Pass 1: discover remote images.
  const first = buildSite(project, { mode: 'export', assets });
  const externalMap = new Map<string, string>();
  const remoteData = new Map<string, Uint8Array>();
  if (opts.bundleRemoteImages !== false && first.externalUrls.length) {
    let done = 0;
    await mapLimit(first.externalUrls, 6, async (url, i) => {
      const data = await opts.fetchBinary(url);
      done++;
      progress(`Downloading images (${done}/${first.externalUrls.length})`, 0.1 + 0.5 * (done / first.externalUrls.length));
      if (data && data.length > 0) {
        const local = remoteFileName(url, i);
        externalMap.set(url, local);
        remoteData.set(local, data);
      } else warnings.push(`Kept remote image (could not download): ${url}`);
    });
  }

  let fonts: Awaited<ReturnType<typeof bundleGoogleFonts>> = null;
  if (opts.bundleFonts !== false) {
    progress('Bundling fonts', 0.65);
    try {
      fonts = await bundleGoogleFonts(project, opts);
    } catch {
      fonts = null;
    }
    if (!fonts && first.fontsUrl) warnings.push('Fonts are loaded from Google Fonts (could not bundle them locally).');
  }

  // Pass 2: final build with local paths.
  const site = buildSite(project, { mode: 'export', assets, externalMap, localFontsCss: fonts?.css ?? null });
  const root = slugify(project.settings.siteName || project.name) || 'website';
  const zip = new JSZip();
  const folder = zip.folder(root)!;
  const assetById = new Map(assets.map((a) => [a.id, a]));
  const listing: { path: string; size: number }[] = [];
  progress('Packing files', 0.75);

  for (const f of site.files as SiteFile[]) {
    if (f.content != null) {
      folder.file(f.path, f.content);
      listing.push({ path: f.path, size: new TextEncoder().encode(f.content).length });
    } else if (f.assetId) {
      const a = assetById.get(f.assetId);
      const data = a ? await opts.fetchAsset(a) : null;
      if (data) {
        folder.file(f.path, data);
        listing.push({ path: f.path, size: data.length });
      } else warnings.push(`Missing uploaded file: ${f.path}`);
    } else if (f.url) {
      const data = remoteData.get(f.path);
      if (data) {
        folder.file(f.path, data);
        listing.push({ path: f.path, size: data.length });
      }
    }
  }
  for (const ff of fonts?.files || []) {
    folder.file(ff.path, ff.data);
    listing.push({ path: ff.path, size: ff.data.length });
  }
  // Keep the documented folder structure even when empty.
  for (const dir of ['assets/images', 'assets/icons', 'assets/fonts']) {
    if (!listing.some((l) => l.path.startsWith(dir + '/'))) folder.folder(dir);
  }
  progress('Compressing', 0.9);
  const data = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  progress('Done', 1);
  return { zip: data, fileName: `${root}.zip`, files: listing.sort((a, b) => a.path.localeCompare(b.path)), warnings };
}
