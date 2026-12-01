import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Folder, FolderPlus, Upload, MoreHorizontal, Pencil, Replace, Trash2, FolderInput, FileVideo, FileText, Search, Image as ImageIcon, Link2 } from 'lucide-react';
import type { Asset } from '@shared/types';
import { api, assetUrl } from '../../lib/api';
import { cn, formatBytes } from '../../lib/utils';
import { Button, Empty, Segmented, Spinner } from '../../ui/controls';
import { Menu } from '../../ui/menu';
import { Modal, confirmDialog, promptDialog } from '../../ui/modal';
import { toast } from '../../ui/toast';
import { useEditor } from '../store';

type Kind = 'all' | 'image' | 'video' | 'other';

function matchesKind(a: Asset, kind: Kind): boolean {
  if (kind === 'all') return true;
  if (kind === 'image') return a.mime.startsWith('image/');
  if (kind === 'video') return a.mime.startsWith('video/');
  return !a.mime.startsWith('image/') && !a.mime.startsWith('video/');
}

export function AssetBrowser({ onPick, initialKind = 'all', compact }: { onPick?: (src: string) => void; initialKind?: Kind; compact?: boolean }) {
  const project = useEditor((s) => s.project)!;
  const assets = useEditor((s) => s.assets);
  const folders = useEditor((s) => s.folders);
  const refresh = useEditor((s) => s.refreshAssets);
  const [folder, setFolder] = useState<string>('');
  const [kind, setKind] = useState<Kind>(initialKind);
  const [q, setQ] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [url, setUrl] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replacing = useRef<string | null>(null);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const upload = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    setUploading(true);
    try {
      const created = await api.uploadAssets(project.id, list, folder);
      toast(`Uploaded ${created.length} file${created.length === 1 ? '' : 's'}`, 'success');
      await refresh();
      if (onPick && created.length === 1) onPick(`asset:${created[0].id}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const visible = assets.filter((a) => (folder === '' || a.folder === folder || a.folder.startsWith(folder + '/')) && matchesKind(a, kind) && a.name.toLowerCase().includes(q.toLowerCase()));

  const actions = (a: Asset) => [
    { label: 'Rename', icon: <Pencil size={13} />, onClick: async () => { const name = await promptDialog({ title: 'Rename file', initial: a.name }); if (name) { await api.updateAsset(a.id, { name }); refresh(); } } },
    { label: 'Move to folder…', icon: <FolderInput size={13} />, onClick: async () => { const f = await promptDialog({ title: 'Move to folder', label: `Folder path (existing: ${folders.join(', ') || 'none'}) — leave empty for root`, initial: a.folder, confirmLabel: 'Move' }); if (f !== null) { await api.updateAsset(a.id, { folder: f }); refresh(); } } },
    { label: 'Replace file…', icon: <Replace size={13} />, onClick: () => { replacing.current = a.id; replaceInput.current?.click(); } },
    { label: 'Copy reference', icon: <Link2 size={13} />, onClick: () => { navigator.clipboard?.writeText(`asset:${a.id}`); toast('Copied asset reference'); } },
    { divider: true, label: '' },
    { label: 'Delete', icon: <Trash2 size={13} />, danger: true, onClick: async () => {
      const uses = JSON.stringify(useEditor.getState().project).split(`asset:${a.id}`).length - 1;
      if (!(await confirmDialog({ title: `Delete “${a.name}”?`, message: uses ? `This file is used ${uses} time${uses === 1 ? '' : 's'} in your site; those images will appear empty.` : 'This file is not used anywhere in your site.', confirmLabel: 'Delete', danger: true }))) return;
      await api.deleteAsset(a.id);
      refresh();
    } },
  ];

  return (
    <div
      className={cn('relative flex h-full flex-col', dragOver && 'ring-2 ring-inset ring-brand-500')}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); upload(e.dataTransfer.files); }}
    >
      <input ref={fileInput} type="file" multiple accept="image/*,video/mp4,video/webm,video/quicktime,.woff,.woff2,.ttf,.otf,application/pdf" hidden onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ''; }} data-testid="asset-upload-input" />
      <input ref={replaceInput} type="file" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f && replacing.current) { await api.replaceAsset(replacing.current, f).catch((err) => toast(err.message, 'error')); toast('File replaced everywhere it is used', 'success'); refresh(); } e.target.value = ''; }} />
      <div className="space-y-2 p-3">
        <div className="flex gap-1.5">
          <Button variant="primary" className="flex-1" icon={uploading ? <Spinner size={13} /> : <Upload size={14} />} onClick={() => fileInput.current?.click()} disabled={uploading}>Upload</Button>
          <Button variant="secondary" icon={<FolderPlus size={14} />} title="New folder" onClick={async () => {
            const name = await promptDialog({ title: 'New folder', label: 'Folder name (use / for sub-folders)', placeholder: 'Logos', confirmLabel: 'Create' });
            if (name) { await api.addFolder(project.id, folder ? `${folder}/${name}` : name); refresh(); setFolder(folder ? `${folder}/${name}` : name); }
          }} />
        </div>
        <div className="relative">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
          <input className="field pl-7" placeholder="Search files" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Segmented size="sm" value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, { value: 'image', label: 'Images' }, { value: 'video', label: 'Videos' }, { value: 'other', label: 'Other' }]} />
        <div className="flex flex-wrap gap-1">
          <FolderChip active={folder === ''} onClick={() => setFolder('')} label="All files" />
          {folders.map((f) => (
            <FolderChip key={f} active={folder === f} onClick={() => setFolder(f)} label={f} onDelete={async () => {
              if (await confirmDialog({ title: `Delete folder “${f}”?`, message: 'Files inside are kept and moved to the root.', confirmLabel: 'Delete folder', danger: true })) { await api.deleteFolder(project.id, f); setFolder(''); refresh(); }
            }} />
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {!visible.length ? (
          <Empty icon={<ImageIcon size={26} />} title={assets.length ? 'No matching files' : 'No files yet'}>Drag & drop images, logos or videos here, or click Upload. PNG, JPG, GIF, WebP, SVG, AVIF, MP4 and WebM are supported.</Empty>
        ) : (
          <div className={cn('grid gap-2', compact ? 'grid-cols-2' : 'grid-cols-4')}>
            {visible.map((a) => (
              <div key={a.id} className="group relative overflow-hidden rounded-lg border border-white/[0.06] bg-ink-800" data-testid="asset-item">
                <button className="checker block aspect-[4/3] w-full overflow-hidden" onClick={() => onPick?.(`asset:${a.id}`)} title={onPick ? 'Use this file' : a.name} style={{ cursor: onPick ? 'pointer' : 'default' }}>
                  {a.mime.startsWith('image/') ? <img src={assetUrl(a.id) + `?v=${a.updatedAt}`} alt={a.name} className="h-full w-full object-cover" loading="lazy" /> : (
                    <span className="flex h-full w-full items-center justify-center bg-ink-750 text-ink-300">{a.mime.startsWith('video/') ? <FileVideo size={26} /> : <FileText size={26} />}</span>
                  )}
                </button>
                <div className="flex items-center gap-1 px-2 py-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11.5px] text-ink-100" title={a.name}>{a.name}</div>
                    <div className="text-[10.5px] text-ink-400">{a.width ? `${a.width}×${a.height} · ` : ''}{formatBytes(a.size)}</div>
                  </div>
                  <Menu trigger={(t) => <button {...t} className="grid h-6 w-6 place-items-center rounded text-ink-300 hover:bg-white/10 hover:text-white" aria-label="File actions"><MoreHorizontal size={13} /></button>} items={actions(a)} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {onPick && (
        <div className="flex gap-2 border-t border-white/[0.06] p-3">
          <input className="field" placeholder="…or paste an image/video URL (https://…)" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Button variant="secondary" disabled={!/^https?:\/\//.test(url)} onClick={() => onPick(url)}>Use URL</Button>
        </div>
      )}
    </div>
  );
}

function FolderChip({ active, label, onClick, onDelete }: { active: boolean; label: string; onClick: () => void; onDelete?: () => void }) {
  return (
    <span className={cn('group inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px]', active ? 'border-brand-500/50 bg-brand-500/15 text-white' : 'border-white/[0.07] text-ink-300 hover:text-ink-100')}>
      <button className="flex items-center gap-1" onClick={onClick}><Folder size={11} />{label}</button>
      {onDelete && <button className="hidden text-ink-400 hover:text-danger group-hover:inline" onClick={onDelete} aria-label="Delete folder">×</button>}
    </span>
  );
}

export default function AssetsPanel() {
  return <AssetBrowser compact />;
}

/** Open the asset picker. Resolves to "asset:<id>", a URL, or null if cancelled. */
export function pickAsset(kind: 'image' | 'video' = 'image'): Promise<string | null> {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = (v: string | null) => {
      resolve(v);
      setTimeout(() => {
        root.unmount();
        host.remove();
      });
    };
    root.render(
      <Modal open onClose={() => done(null)} title={kind === 'video' ? 'Choose a video' : 'Choose an image'} width={880} bodyClassName="p-0 h-[66vh]">
        <AssetBrowser onPick={(v) => done(v)} initialKind={kind} />
      </Modal>,
    );
  });
}
