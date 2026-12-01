import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Monitor, Smartphone, Tablet, X } from 'lucide-react';
import { pageFileName } from '@shared/render';
import { useEditor } from '../store';
import { STATIC } from '../../lib/api';
import { cn } from '../../lib/utils';
import { Button, Segmented, Spinner } from '../../ui/controls';
import { interactiveDocument } from '../../components/SitePreview';

/**
 * Full-screen, fully interactive preview. With a server it loads the preview
 * route (the same files as the export); in the browser-only build it renders a
 * self-contained document and handles page links itself.
 */
export default function PreviewModal() {
  const open = useEditor((s) => s.previewOpen);
  const project = useEditor((s) => s.project);
  const editorPageId = useEditor((s) => s.pageId);
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [ready, setReady] = useState(false);
  const [stamp, setStamp] = useState(0);
  const [pageId, setPageId] = useState(editorPageId);
  const frameRef = useRef<HTMLIFrameElement>(null);

  // Browser-only build: the preview document posts page-link clicks here.
  useEffect(() => {
    if (!open || !STATIC) return;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow || e.data?.kepPreview !== 'navigate') return;
      const target = useEditor.getState().project?.pages.find((p) => pageFileName(p) === e.data.file);
      if (target) setPageId(target.id);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setReady(false);
    setPageId(useEditor.getState().pageId);
    const s = useEditor.getState();
    (s.dirty ? s.save() : Promise.resolve(true)).then(() => {
      setStamp(Date.now());
      setReady(true);
    });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && useEditor.getState().set({ previewOpen: false });
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open || !project) return null;
  const page = project.pages.find((p) => p.id === pageId) || project.pages[0];
  const url = `/preview/${project.id}/${page.isHome ? '' : pageFileName(page)}`;
  const width = device === 'desktop' ? '100%' : device === 'tablet' ? 834 : 390;

  return (
    <div className="fixed inset-0 z-[400] flex animate-fade-in flex-col bg-ink-950" data-testid="preview-modal">
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-white/[0.06] px-4">
        <div className="text-[13px] font-semibold text-white">Preview</div>
        <div className="hidden text-[12px] text-ink-400 md:block">{project.name} · {page.name} · links, menus, forms, cart and animations are live</div>
        <Segmented className="mx-auto w-48" value={device} onChange={setDevice} options={[{ value: 'desktop', label: <Monitor size={14} />, title: 'Desktop' }, { value: 'tablet', label: <Tablet size={14} />, title: 'Tablet' }, { value: 'mobile', label: <Smartphone size={14} />, title: 'Mobile' }]} />
        {!STATIC && <Button size="sm" variant="secondary" icon={<ExternalLink size={13} />} onClick={() => window.open(url, '_blank')}>Open in new tab</Button>}
        <button className="grid h-8 w-8 place-items-center rounded-md text-ink-300 hover:bg-white/10 hover:text-white" onClick={() => useEditor.getState().set({ previewOpen: false })} aria-label="Close preview"><X size={16} /></button>
      </div>
      <div className="flex min-h-0 flex-1 justify-center overflow-hidden p-4">
        {!ready ? (
          <div className="grid place-items-center text-ink-300"><Spinner /></div>
        ) : STATIC ? (
          <iframe ref={frameRef} key={`${stamp}-${page.id}`} title="Site preview" srcDoc={interactiveDocument(project, page)} className={cn('h-full border-0 bg-white shadow-2xl', device !== 'desktop' && 'rounded-lg')} style={{ width }} />
        ) : (
          <iframe key={`${stamp}-${page.id}`} title="Site preview" src={`${url}?t=${stamp}`} className={cn('h-full border-0 bg-white shadow-2xl', device !== 'desktop' && 'rounded-lg')} style={{ width }} />
        )}
      </div>
    </div>
  );
}
