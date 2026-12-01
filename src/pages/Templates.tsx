import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye } from 'lucide-react';
import { TEMPLATES, TEMPLATE_CATEGORIES, projectFromTemplate } from '@shared/templates';
import type { Project } from '@shared/types';
import { api } from '../lib/api';
import { cn } from '../lib/utils';
import { Button, Segmented } from '../ui/controls';
import { Modal, promptDialog } from '../ui/modal';
import { toast } from '../ui/toast';
import { SitePreview, previewDocument } from '../components/SitePreview';

const projectCache = new Map<string, Project>();
const htmlCache = new Map<string, string>();

export function templateProject(id: string): Project {
  if (!projectCache.has(id)) projectCache.set(id, projectFromTemplate(id));
  return projectCache.get(id)!;
}

export function templateHtml(id: string, pageIndex = 0): string {
  const key = `${id}:${pageIndex}`;
  if (!htmlCache.has(key)) {
    const p = templateProject(id);
    htmlCache.set(key, previewDocument(p, p.pages[pageIndex] || p.pages[0]));
  }
  return htmlCache.get(key)!;
}

export async function startFromTemplate(id: string, navigate: (to: string) => void) {
  const t = TEMPLATES.find((x) => x.id === id)!;
  const name = await promptDialog({ title: `Use “${t.name}”`, label: 'Site name', initial: t.siteName, confirmLabel: 'Create site' });
  if (!name) return;
  try {
    const p = await api.createProject({ templateId: id, name });
    toast(`Created “${p.name}” from ${t.name}`, 'success');
    navigate(`/editor/${p.id}`);
  } catch (e) {
    toast((e as Error).message, 'error');
  }
}

export default function TemplatesPage() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [category, setCategory] = useState<string>('All');
  const previewId = params.get('preview');
  const list = useMemo(() => TEMPLATES.filter((t) => category === 'All' || t.category === category), [category]);

  return (
    <div className="mx-auto max-w-[1320px] px-10 py-9">
      <header className="mb-6">
        <h1 className="text-[24px] font-semibold tracking-tight text-white">Templates</h1>
        <p className="mt-1 text-[13px] text-ink-300">Complete multi-page websites. Every section, image and word is editable.</p>
      </header>
      <div className="mb-7 flex flex-wrap gap-1.5">
        {['All', ...TEMPLATE_CATEGORIES].map((c) => {
          const count = c === 'All' ? TEMPLATES.length : TEMPLATES.filter((t) => t.category === c).length;
          return (
            <button key={c} onClick={() => setCategory(c)} className={cn('h-8 rounded-full border px-3.5 text-[12.5px] font-medium transition', category === c ? 'border-white/20 bg-white/[0.1] text-white' : 'border-white/[0.07] text-ink-300 hover:border-white/15 hover:text-ink-100')}>
              {c} <span className="ml-0.5 text-ink-400">{count}</span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {list.map((t) => (
          <article key={t.id} className="group overflow-hidden rounded-xl border border-white/[0.07] bg-ink-800 transition hover:border-white/[0.16]" data-testid="template-card">
            <div className="relative">
              <SitePreview html={templateHtml(t.id)} height={900} />
              <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-0 backdrop-blur-[1px] transition group-hover:opacity-100">
                <Button variant="secondary" icon={<Eye size={14} />} onClick={() => setParams({ preview: t.id })}>Preview</Button>
                <Button variant="primary" onClick={() => startFromTemplate(t.id, nav)}>Use template</Button>
              </div>
            </div>
            <div className="px-4 py-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-semibold text-white">{t.name}</h3>
                <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] text-ink-300">{t.category}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-ink-300">{t.description}</p>
              <div className="mt-2 text-[11.5px] text-ink-400">{templateProject(t.id).pages.length} pages · {templateProject(t.id).pages.map((p) => p.name).join(', ')}</div>
            </div>
          </article>
        ))}
      </div>
      {previewId && <TemplatePreviewModal id={previewId} onClose={() => setParams({})} onUse={() => startFromTemplate(previewId, nav)} />}
    </div>
  );
}

function TemplatePreviewModal({ id, onClose, onUse }: { id: string; onClose: () => void; onUse: () => void }) {
  const t = TEMPLATES.find((x) => x.id === id);
  const [pageIndex, setPageIndex] = useState(0);
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  if (!t) return null;
  const project = templateProject(id);
  return (
    <Modal open onClose={onClose} width={1240} bodyClassName="p-0" title={<span className="flex items-center gap-2">{t.name}<span className="text-[12px] font-normal text-ink-300">· {t.category}</span></span>} footer={<><div className="mr-auto text-[12px] text-ink-300">{t.description}</div><Button variant="primary" onClick={onUse} icon={<ArrowRight size={14} />}>Use this template</Button></>}>
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2">
        <div className="flex gap-1">
          {project.pages.map((p, i) => (
            <button key={p.id} onClick={() => setPageIndex(i)} className={cn('h-7 rounded-md px-2.5 text-[12px]', i === pageIndex ? 'bg-white/[0.08] text-white' : 'text-ink-300 hover:text-ink-100')}>{p.name}</button>
          ))}
        </div>
        <Segmented className="ml-auto w-44" value={device} onChange={setDevice} options={[{ value: 'desktop', label: 'Desktop' }, { value: 'mobile', label: 'Mobile' }]} />
      </div>
      <div className="flex h-[70vh] justify-center overflow-hidden bg-ink-950 p-4">
        <iframe title="Template preview" srcDoc={templateHtml(id, pageIndex)} className="h-full rounded-md border-0 bg-white shadow-2xl" style={{ width: device === 'mobile' ? 390 : '100%' }} />
      </div>
    </Modal>
  );
}
