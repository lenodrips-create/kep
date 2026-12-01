import { useState } from 'react';
import { CheckCircle2, Download, FileArchive, FileJson, AlertTriangle, Server } from 'lucide-react';
import { exportSiteZip, type ExportResult } from '@shared/zip';
import { slugify } from '@shared/util';
import { api, assetUrl, STATIC } from '../../lib/api';
import { getLocalAssetBlob } from '../../lib/localApi';
import { downloadBlob, formatBytes } from '../../lib/utils';
import { Button, Toggle } from '../../ui/controls';
import { Modal } from '../../ui/modal';
import { toast } from '../../ui/toast';
import { useEditor } from '../store';

async function fetchBytes(url: string): Promise<Uint8Array | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    const res = await fetch(url, { signal: ctrl.signal, mode: 'cors', credentials: 'omit' });
    clearTimeout(timer);
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
}

export default function ExportDialog() {
  const open = useEditor((s) => s.exportOpen);
  const project = useEditor((s) => s.project);
  const [bundleImages, setBundleImages] = useState(true);
  const [bundleFonts, setBundleFonts] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ msg: string; f: number } | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  if (!open || !project) return null;
  const close = () => {
    if (busy) return;
    setResult(null);
    setProgress(null);
    useEditor.getState().set({ exportOpen: false });
  };

  const run = async () => {
    setBusy(true);
    setResult(null);
    try {
      const s = useEditor.getState();
      if (s.dirty) await s.save();
      await s.refreshAssets();
      const r = await exportSiteZip(useEditor.getState().project!, useEditor.getState().assets, {
        bundleRemoteImages: bundleImages,
        bundleFonts,
        fetchAsset: async (a) => {
          if (STATIC) {
            const blob = await getLocalAssetBlob(a.id);
            return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
          }
          return fetchBytes(assetUrl(a.id));
        },
        fetchBinary: fetchBytes,
        fetchText: async (url) => {
          try {
            const res = await fetch(url);
            return res.ok ? await res.text() : null;
          } catch {
            return null;
          }
        },
        onProgress: (msg, f) => setProgress({ msg, f }),
      });
      downloadBlob(r.zip, r.fileName);
      setResult(r);
      toast(`Downloaded ${r.fileName}`, 'success');
    } catch (e) {
      toast(`Export failed: ${(e as Error).message}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const serverExport = async () => {
    setBusy(true);
    try {
      const s = useEditor.getState();
      if (s.dirty) await s.save();
      const r = await api.serverExport(project.id);
      window.location.href = r.url;
      toast(`Server built ${r.fileName} (${formatBytes(r.size)})`, 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const backup = async () => {
    const s = useEditor.getState();
    if (s.dirty) await s.save();
    // In the browser version uploads exist only on this device, so include them.
    const assets = STATIC
      ? await Promise.all(s.assets.map(async (a) => {
          const blob = await getLocalAssetBlob(a.id);
          const dataUrl = blob ? await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(blob); }) : '';
          return { id: a.id, name: a.name, folder: a.folder, kind: a.kind, mime: a.mime, dataUrl };
        }))
      : undefined;
    const json = JSON.stringify({ kep: 1, exportedAt: new Date().toISOString(), project: useEditor.getState().project, ...(assets ? { assets: assets.filter((a) => a.dataUrl) } : {}) }, null, 2);
    downloadBlob(new Blob([json], { type: 'application/json' }), `${slugify(project.name)}.kep.json`);
  };

  const pages = project.pages.length;
  const total = result?.files.reduce((s, f) => s + f.size, 0) ?? 0;
  return (
    <Modal open onClose={close} title="Export website" width={620} footer={<><Button variant="ghost" icon={<FileJson size={14} />} onClick={backup} className="mr-auto">Project backup (.json)</Button>{!STATIC && <Button variant="secondary" icon={<Server size={14} />} onClick={serverExport} disabled={busy}>Build on server</Button>}<Button variant="primary" icon={<Download size={14} />} onClick={run} loading={busy} data-testid="download-zip">Download ZIP</Button></>}>
      <div className="flex gap-4">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300"><FileArchive size={22} /></div>
        <div className="text-[12.5px] leading-relaxed text-ink-200">
          A complete static website: <b className="text-white">{pages} HTML page{pages === 1 ? '' : 's'}</b>, <code className="text-ink-100">css/style.css</code>, <code className="text-ink-100">css/responsive.css</code>, <code className="text-ink-100">js/main.js</code>, <code className="text-ink-100">js/navigation.js</code>, your uploaded assets and a README with deployment steps. It runs anywhere — GitHub Pages, Netlify, Vercel or any web host — without Kep.
        </div>
      </div>
      <div className="mt-5 space-y-3 rounded-lg border border-white/[0.06] bg-ink-850 p-3.5">
        <Toggle checked={bundleImages} onChange={setBundleImages} label={<span><b className="font-medium text-ink-100">Bundle remote images</b><span className="block text-[11.5px] text-ink-400">Download template/stock photos into assets/images so nothing loads from other servers.</span></span>} />
        <Toggle checked={bundleFonts} onChange={setBundleFonts} label={<span><b className="font-medium text-ink-100">Bundle web fonts</b><span className="block text-[11.5px] text-ink-400">Self-host Google Fonts in assets/fonts (better privacy, works offline).</span></span>} />
      </div>
      {progress && busy && (
        <div className="mt-5">
          <div className="mb-1.5 flex justify-between text-[12px] text-ink-300"><span>{progress.msg}</span><span>{Math.round(progress.f * 100)}%</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-ink-650"><div className="h-full rounded-full bg-brand-500 transition-[width]" style={{ width: `${progress.f * 100}%` }} /></div>
        </div>
      )}
      {result && (
        <div className="mt-5" data-testid="export-result">
          <div className="mb-2 flex items-center gap-2 text-[13px] font-medium text-ok"><CheckCircle2 size={15} /> {result.fileName} · {result.files.length} files · {formatBytes(total)} uncompressed, {formatBytes(result.zip.length)} zipped</div>
          <div className="max-h-44 overflow-y-auto rounded-lg border border-white/[0.06] bg-ink-950 p-2 font-mono text-[11px] text-ink-300">
            {result.files.map((f) => <div key={f.path} className="flex justify-between gap-4"><span className="truncate">{f.path}</span><span className="shrink-0 text-ink-500">{formatBytes(f.size)}</span></div>)}
          </div>
          {result.warnings.length > 0 && (
            <div className="mt-2 space-y-1 text-[11.5px] text-warn">
              {result.warnings.slice(0, 4).map((w, i) => <div key={i} className="flex gap-1.5"><AlertTriangle size={12} className="mt-0.5 shrink-0" />{w}</div>)}
              {result.warnings.length > 4 && <div className="pl-5">…and {result.warnings.length - 4} more</div>}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
