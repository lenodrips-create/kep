import { useEffect, useState } from 'react';
import { Bookmark, Bot, Clock, History, RotateCcw, Sparkles, Eye, Plus, Wand2 } from 'lucide-react';
import type { Project, VersionInfo } from '@shared/types';
import { api } from '../../lib/api';
import { cn, timeAgo } from '../../lib/utils';
import { Badge, Button, Spinner } from '../../ui/controls';
import { Modal, confirmDialog, promptDialog } from '../../ui/modal';
import { toast } from '../../ui/toast';
import { useEditor } from '../store';
import { previewDocument } from '../../components/SitePreview';

const SOURCE: Record<string, { label: string; icon: React.ReactNode; tone: 'neutral' | 'brand' | 'ok' | 'warn' }> = {
  manual: { label: 'Saved', icon: <Bookmark size={12} />, tone: 'ok' },
  auto: { label: 'Autosave', icon: <Clock size={12} />, tone: 'neutral' },
  ai: { label: 'AI', icon: <Sparkles size={12} />, tone: 'brand' },
  mcp: { label: 'Claude', icon: <Bot size={12} />, tone: 'brand' },
  restore: { label: 'Restore', icon: <RotateCcw size={12} />, tone: 'warn' },
  create: { label: 'Created', icon: <Wand2 size={12} />, tone: 'neutral' },
  import: { label: 'Import', icon: <Wand2 size={12} />, tone: 'neutral' },
};

export async function saveNamedVersion() {
  const s = useEditor.getState();
  if (!s.project) return;
  const label = await promptDialog({ title: 'Save version', label: 'Name this version', initial: `Version ${new Date().toLocaleString()}`, confirmLabel: 'Save version' });
  if (!label) return;
  if (s.dirty) await s.save();
  await api.createVersion(s.project.id, label);
  toast(`Saved version “${label}”`, 'success');
  window.dispatchEvent(new CustomEvent('kep:versions-changed'));
}

export default function VersionsPanel() {
  const project = useEditor((s) => s.project)!;
  const revision = useEditor((s) => s.revision);
  const [versions, setVersions] = useState<VersionInfo[] | null>(null);
  const [preview, setPreview] = useState<{ v: VersionInfo; data: Project } | null>(null);
  const load = () => api.listVersions(project.id).then(setVersions);
  useEffect(() => {
    load();
    const on = () => load();
    window.addEventListener('kep:versions-changed', on);
    return () => window.removeEventListener('kep:versions-changed', on);
  }, [project.id, revision]); // eslint-disable-line react-hooks/exhaustive-deps

  const restore = async (v: VersionInfo) => {
    if (!(await confirmDialog({ title: 'Restore this version?', message: <>Your site will be rolled back to “{v.label}” from {new Date(v.createdAt).toLocaleString()}. The current state is saved first, so you can undo this too.</>, confirmLabel: 'Restore' }))) return;
    const s = useEditor.getState();
    if (s.dirty) await s.save();
    await api.restoreVersion(project.id, v.id);
    await s.reloadFromServer(`Restored “${v.label}”`);
    setPreview(null);
    load();
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-3 pb-2 pt-3">
        <div className="panel-title">Version history</div>
        <Button size="sm" variant="ghost" icon={<Plus size={13} />} onClick={saveNamedVersion}>Save version</Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {!versions ? <div className="grid h-32 place-items-center text-ink-300"><Spinner /></div> : versions.map((v, i) => {
          const src = SOURCE[v.source] || SOURCE.auto;
          return (
            <div key={v.id} className="group relative rounded-md px-2 py-2 hover:bg-white/[0.04]" data-testid="version-row">
              <div className="flex items-start gap-2">
                <div className={cn('mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full', i === 0 ? 'bg-brand-500/20 text-brand-300' : 'bg-white/[0.05] text-ink-300')}>{src.icon}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] text-ink-100" title={v.label}>{v.label}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-400"><Badge tone={src.tone}>{src.label}</Badge>{timeAgo(v.createdAt)} · rev {v.revision}</div>
                </div>
              </div>
              <div className="absolute right-1.5 top-1.5 hidden gap-1 group-hover:flex">
                <button className="grid h-6 w-6 place-items-center rounded bg-ink-700 text-ink-200 hover:text-white" title="Preview" onClick={async () => setPreview({ v, data: await api.getVersion(project.id, v.id) })}><Eye size={12} /></button>
                <button className="grid h-6 w-6 place-items-center rounded bg-ink-700 text-ink-200 hover:text-white" title="Restore" onClick={() => restore(v)}><RotateCcw size={12} /></button>
              </div>
            </div>
          );
        })}
        {versions && !versions.length && <div className="p-4 text-center text-[12px] text-ink-300"><History size={20} className="mx-auto mb-2" />No versions yet.</div>}
      </div>
      {preview && (
        <Modal open onClose={() => setPreview(null)} width={1100} bodyClassName="p-0" title={`Preview · ${preview.v.label}`} footer={<><span className="mr-auto text-[12px] text-ink-300">{new Date(preview.v.createdAt).toLocaleString()} · {preview.data.pages.length} pages</span><Button variant="primary" icon={<RotateCcw size={13} />} onClick={() => restore(preview.v)}>Restore this version</Button></>}>
          <iframe title="Version preview" className="h-[65vh] w-full border-0 bg-white" srcDoc={previewDocument(preview.data, preview.data.pages.find((p) => p.isHome) || preview.data.pages[0])} />
        </Modal>
      )}
    </div>
  );
}
