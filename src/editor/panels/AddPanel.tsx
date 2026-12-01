import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { Project } from '@shared/types';
import { COMPONENT_CATEGORIES, COMPONENT_LIST, instantiate } from '@shared/components';
import { SECTION_PRESETS, type SectionPreset } from '@shared/sections';
import { insertNode } from '@shared/ops';
import { useEditor } from '../store';
import { beginDrag, insertAtDefault, adaptToSite } from '../canvas/dnd';
import { componentIcon } from '../icons';
import { cn } from '../../lib/utils';
import { Segmented } from '../../ui/controls';
import { Modal } from '../../ui/modal';
import { SitePreview, previewDocument } from '../../components/SitePreview';
import { frame } from '../canvas/frame';

const previewCache = new Map<string, string>();

function sectionPreviewHtml(project: Project, preset: SectionPreset): string {
  const key = `${preset.id}:${JSON.stringify(project.theme)}`;
  if (!previewCache.has(key)) {
    const node = instantiate(preset.create());
    const temp: Project = { ...project, pages: [{ id: 'preview', name: 'Preview', slug: 'preview', isHome: true, showInNav: true, seo: { title: '', description: '' }, elements: [node] }] };
    previewCache.set(key, previewDocument(temp, temp.pages[0]));
  }
  return previewCache.get(key)!;
}

export function openSectionPicker(index: number) {
  useEditor.getState().set({ sectionPicker: index });
}

export default function AddPanel() {
  const [tab, setTab] = useState<'elements' | 'sections'>('elements');
  const [q, setQ] = useState('');
  return (
    <div className="flex h-full flex-col">
      <div className="space-y-2.5 px-3 pb-2 pt-3">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'elements', label: 'Elements' }, { value: 'sections', label: 'Sections' }]} />
        <div className="relative">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'elements' ? 'Search elements' : 'Search sections'} className="field pl-7" />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">{tab === 'elements' ? <ElementList q={q} /> : <SectionList q={q} />}</div>
    </div>
  );
}

function ElementList({ q }: { q: string }) {
  const items = COMPONENT_LIST.filter((c) => c.type !== 'column' && (`${c.label} ${c.description} ${c.type}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="space-y-4">
      {COMPONENT_CATEGORIES.map((cat) => {
        const list = items.filter((c) => c.category === cat);
        if (!list.length) return null;
        return (
          <div key={cat}>
            <div className="panel-title mb-2 mt-1">{cat}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {list.map((c) => {
                const Icon = componentIcon(c.icon);
                return (
                  <button
                    key={c.type}
                    title={`${c.description} — drag onto the canvas or click to insert`}
                    onPointerDown={(e) => beginDrag(e, { kind: 'new', type: c.type }, { label: c.label, onClick: () => insertAtDefault({ kind: 'new', type: c.type }) })}
                    className="group flex h-[62px] touch-none select-none flex-col items-center justify-center gap-1.5 rounded-lg border border-white/[0.06] bg-ink-800 text-[11.5px] font-medium text-ink-200 transition hover:border-brand-500/40 hover:bg-ink-750 hover:text-white"
                    data-testid={`add-${c.type}`}
                  >
                    <Icon size={18} strokeWidth={1.6} className="text-ink-300 transition group-hover:text-brand-400" />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SectionList({ q, onPick }: { q: string; onPick?: (presetId: string) => void }) {
  const project = useEditor((s) => s.project)!;
  const list = useMemo(() => SECTION_PRESETS.filter((p) => `${p.label} ${p.keywords.join(' ')} ${p.category}`.toLowerCase().includes(q.toLowerCase())), [q]);
  const categories = [...new Set(list.map((p) => p.category))];
  return (
    <div className="space-y-4">
      {categories.map((cat) => (
        <div key={cat}>
          <div className="panel-title mb-2 mt-1">{cat}</div>
          <div className="space-y-2">
            {list.filter((p) => p.category === cat).map((p) => (
              <button
                key={p.id}
                onPointerDown={onPick ? undefined : (e) => beginDrag(e, { kind: 'preset', presetId: p.id }, { label: p.label, onClick: () => insertAtDefault({ kind: 'preset', presetId: p.id }) })}
                onClick={onPick ? () => onPick(p.id) : undefined}
                className="group block w-full touch-none select-none overflow-hidden rounded-lg border border-white/[0.06] bg-ink-800 text-left transition hover:border-brand-500/50"
                data-testid={`section-${p.id}`}
              >
                <SitePreview html={sectionPreviewHtml(project, p)} width={1280} height={640} className="pointer-events-none" />
                <div className="px-2.5 py-1.5 text-[11.5px] font-medium text-ink-200 group-hover:text-white">{p.label}</div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Modal used by the "+ Add section" buttons on the canvas. */
export function SectionPickerModal() {
  const index = useEditor((s) => s.sectionPicker);
  const [q, setQ] = useState('');
  const close = () => useEditor.getState().set({ sectionPicker: null });
  if (index === null) return null;
  const pick = (presetId: string) => {
    const preset = SECTION_PRESETS.find((p) => p.id === presetId)!;
    const node = instantiate(preset.create());
    adaptToSite(node);
    const s = useEditor.getState();
    s.update(`Add ${preset.label}`, (d) => {
      insertNode(d, { pageId: s.pageId, parentId: null, index }, node);
    }, { select: node.id });
    close();
    setTimeout(() => frame.scrollIntoView(node.id), 80);
  };
  return (
    <Modal open onClose={close} title="Add a section" width={920} bodyClassName="p-0">
      <div className="border-b border-white/[0.06] p-3">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: pricing, testimonials, contact…" className="field h-9" />
      </div>
      <div className={cn('max-h-[64vh] overflow-y-auto p-4 [&_.space-y-2]:grid [&_.space-y-2]:grid-cols-3 [&_.space-y-2]:gap-3 [&_.space-y-2]:space-y-0')}>
        <SectionList q={q} onPick={pick} />
      </div>
    </Modal>
  );
}
