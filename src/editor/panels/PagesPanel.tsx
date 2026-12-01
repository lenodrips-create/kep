import { useState } from 'react';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { FileText, Home, MoreHorizontal, Plus, GripVertical, Copy, Pencil, Trash2, EyeOff, Settings2, ArrowUp, ArrowDown, X } from 'lucide-react';
import type { Page } from '@shared/types';
import { instantiate } from '@shared/components';
import { addPage, deletePage, duplicatePage, navItemsFromPages, reorderPages, setHomePage, updatePage } from '@shared/ops';
import { generatePageSections } from '@shared/generator';
import { pageFileName } from '@shared/render';
import { uid } from '@shared/util';
import { useEditor } from '../store';
import { cn } from '../../lib/utils';
import { Button, Segmented, Toggle } from '../../ui/controls';
import { Menu } from '../../ui/menu';
import { Modal, confirmDialog, promptDialog } from '../../ui/modal';
import { LinkField } from '../inspector/fields';

const PAGE_KINDS = [
  { id: 'blank', label: 'Blank page', desc: 'Header and footer only' },
  { id: 'About', label: 'About', desc: 'Story, stats, team' },
  { id: 'Services', label: 'Services', desc: 'Offerings, process, FAQ' },
  { id: 'Contact', label: 'Contact', desc: 'Form, details, map' },
  { id: 'Pricing', label: 'Pricing', desc: 'Plans and FAQ' },
  { id: 'Gallery', label: 'Gallery / Work', desc: 'Image grid' },
  { id: 'Blog', label: 'Blog', desc: 'Article cards' },
  { id: 'FAQ', label: 'FAQ', desc: 'Questions and answers' },
  { id: 'Shop', label: 'Shop', desc: 'Product grid with cart' },
  { id: 'Menu', label: 'Menu', desc: 'Restaurant menu' },
];

export default function PagesPanel() {
  const project = useEditor((s) => s.project)!;
  const pageId = useEditor((s) => s.pageId);
  const update = useEditor((s) => s.update);
  const [adding, setAdding] = useState(false);
  const [settingsFor, setSettingsFor] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const ids = project.pages.map((p) => p.id);
    const next = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
    update('Reorder pages', (d) => reorderPages(d, next));
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-3 pb-2 pt-3">
        <div className="panel-title">Pages</div>
        <Button size="sm" variant="ghost" icon={<Plus size={13} />} onClick={() => setAdding(true)} data-testid="add-page">Add page</Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={project.pages.map((p) => p.id)} strategy={verticalListSortingStrategy}>
            {project.pages.map((p) => <PageRow key={p.id} page={p} active={p.id === pageId} onSettings={() => setSettingsFor(p.id)} />)}
          </SortableContext>
        </DndContext>
        <NavigationEditor />
      </div>
      <AddPageModal open={adding} onClose={() => setAdding(false)} />
      {settingsFor && <PageSettingsModal pageId={settingsFor} onClose={() => setSettingsFor(null)} />}
    </div>
  );
}

function PageRow({ page, active, onSettings }: { page: Page; active: boolean; onSettings: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: page.id });
  const s = useEditor.getState;
  const rename = async () => {
    const name = await promptDialog({ title: 'Rename page', initial: page.name, confirmLabel: 'Rename' });
    if (name) s().update('Rename page', (d) => { updatePage(d, page.id, { name }); });
  };
  const remove = async () => {
    if (s().project!.pages.length <= 1) return;
    if (!(await confirmDialog({ title: `Delete “${page.name}”?`, message: 'The page and its content will be removed. You can undo or restore it from version history.', confirmLabel: 'Delete page', danger: true }))) return;
    s().update('Delete page', (d) => { deletePage(d, page.id); });
  };
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('group flex h-9 items-center gap-1.5 rounded-md pl-1 pr-1 text-[12.5px]', active ? 'bg-white/[0.08] text-white' : 'text-ink-200 hover:bg-white/[0.04]', isDragging && 'z-10 bg-ink-650 shadow-lg')}
      data-testid="page-row"
    >
      <span {...attributes} {...listeners} className="grid h-6 w-5 cursor-grab place-items-center text-ink-500 opacity-0 group-hover:opacity-100 active:cursor-grabbing"><GripVertical size={13} /></span>
      <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => s().setPage(page.id)} onDoubleClick={rename}>
        {page.isHome ? <Home size={14} className="shrink-0 text-brand-400" /> : <FileText size={14} className="shrink-0 text-ink-300" />}
        <span className="truncate">{page.name}</span>
        {!page.showInNav && <EyeOff size={12} className="shrink-0 text-ink-400" aria-label="Hidden from navigation" />}
        <span className="ml-auto truncate pl-2 text-[11px] text-ink-400">{pageFileName(page)}</span>
      </button>
      <Menu
        trigger={(t) => <button {...t} className="grid h-6 w-6 place-items-center rounded text-ink-300 opacity-0 hover:bg-white/10 hover:text-white group-hover:opacity-100" aria-label="Page actions"><MoreHorizontal size={14} /></button>}
        items={[
          { label: 'Page settings & SEO', icon: <Settings2 size={13} />, onClick: onSettings },
          { label: 'Rename', icon: <Pencil size={13} />, onClick: rename },
          { label: 'Duplicate', icon: <Copy size={13} />, onClick: () => s().update('Duplicate page', (d) => { const c = duplicatePage(d, page.id); setTimeout(() => s().setPage(c.id)); }) },
          { label: 'Set as home page', icon: <Home size={13} />, disabled: page.isHome, onClick: () => s().update('Set home page', (d) => setHomePage(d, page.id)) },
          { label: page.showInNav ? 'Hide from navigation' : 'Show in navigation', icon: <EyeOff size={13} />, onClick: () => s().update('Toggle navigation', (d) => { updatePage(d, page.id, { showInNav: !page.showInNav }); }) },
          { divider: true, label: '' },
          { label: 'Delete page', icon: <Trash2 size={13} />, danger: true, disabled: s().project!.pages.length <= 1, onClick: remove },
        ]}
      />
    </div>
  );
}

function AddPageModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState('blank');
  const create = () => {
    const s = useEditor.getState();
    const pageName = name.trim() || (kind === 'blank' ? 'New page' : kind);
    let newId = '';
    s.update(`Add page ${pageName}`, (d) => {
      const sections = kind === 'blank' ? [] : generatePageSections(d, kind).map(instantiate);
      newId = addPage(d, { name: pageName, elements: sections }).id;
    });
    if (newId) s.setPage(newId);
    setName('');
    setKind('blank');
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Add page" width={560} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={create} data-testid="create-page">Create page</Button></>}>
      <label className="mb-1.5 block text-[12px] font-medium text-ink-200">Page name</label>
      <input autoFocus className="field mb-5 h-9" value={name} placeholder={kind === 'blank' ? 'e.g. Team' : kind} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} data-testid="page-name-input" />
      <div className="mb-2 text-[12px] font-medium text-ink-200">Start with</div>
      <div className="grid grid-cols-2 gap-2">
        {PAGE_KINDS.map((k) => (
          <button key={k.id} onClick={() => setKind(k.id)} className={cn('rounded-lg border px-3 py-2.5 text-left transition', kind === k.id ? 'border-brand-500/60 bg-brand-500/10' : 'border-white/[0.07] hover:border-white/[0.15]')}>
            <div className="text-[12.5px] font-medium text-ink-50">{k.label}</div>
            <div className="text-[11.5px] text-ink-300">{k.desc}</div>
          </button>
        ))}
      </div>
      <p className="mt-4 text-[11.5px] text-ink-400">New pages copy the site’s navigation bar and footer, and appear in the menu automatically.</p>
    </Modal>
  );
}

function PageSettingsModal({ pageId, onClose }: { pageId: string; onClose: () => void }) {
  const page = useEditor((s) => s.project!.pages.find((p) => p.id === pageId));
  const update = useEditor((s) => s.update);
  if (!page) return null;
  const set = (changes: Parameters<typeof updatePage>[2], key: string) => update('Page settings', (d) => { updatePage(d, pageId, changes); }, { coalesce: `page-${pageId}-${key}` });
  return (
    <Modal open onClose={onClose} title={`${page.name} · Page settings`} width={520} footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
      <div className="space-y-4">
        <PageSettingsFields page={page} set={set} />
      </div>
    </Modal>
  );
}

export function PageSettingsFields({ page, set }: { page: Page; set: (changes: Parameters<typeof updatePage>[2], key: string) => void }) {
  return (
    <>
      <div>
        <label className="mb-1 block text-[12px] text-ink-300">Page name</label>
        <input className="field" value={page.name} onChange={(e) => e.target.value.trim() && set({ name: e.target.value }, 'name')} />
      </div>
      <div>
        <label className="mb-1 block text-[12px] text-ink-300">URL / file name</label>
        <div className="flex items-center gap-1.5">
          <input className="field" disabled={page.isHome} value={page.isHome ? 'index' : page.slug} onChange={(e) => set({ slug: e.target.value }, 'slug')} />
          <span className="text-[12px] text-ink-400">.html</span>
        </div>
        {page.isHome && <p className="mt-1 text-[11px] text-ink-400">The home page is always exported as index.html.</p>}
      </div>
      <div>
        <label className="mb-1 block text-[12px] text-ink-300">SEO title</label>
        <input className="field" value={page.seo.title} placeholder={`${page.name} — your site`} onChange={(e) => set({ seo: { title: e.target.value } }, 'seo-title')} />
      </div>
      <div>
        <label className="mb-1 flex justify-between text-[12px] text-ink-300"><span>Meta description</span><span className={cn(page.seo.description.length > 160 && 'text-warn')}>{page.seo.description.length}/160</span></label>
        <textarea className="field" rows={3} value={page.seo.description} placeholder="A one or two sentence summary shown in search results." onChange={(e) => set({ seo: { description: e.target.value } }, 'seo-desc')} />
      </div>
      <Toggle checked={page.showInNav} onChange={(v) => set({ showInNav: v }, 'nav')} label="Show in navigation menu" />
      {!page.isHome && <Button size="sm" variant="secondary" icon={<Home size={13} />} onClick={() => set({ isHome: true }, 'home')}>Set as home page</Button>}
    </>
  );
}

function NavigationEditor() {
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const nav = project.navigation;
  const setMode = (mode: 'auto' | 'custom') =>
    update('Navigation mode', (d) => {
      d.navigation.mode = mode;
      if (mode === 'custom' && !d.navigation.items.length) d.navigation.items = navItemsFromPages(d);
    });
  return (
    <div className="mt-5 border-t border-white/[0.06] pt-4">
      <div className="mb-2 flex items-center justify-between px-1">
        <div className="panel-title">Navigation menu</div>
      </div>
      <div className="px-1">
        <Segmented value={nav.mode} onChange={setMode} options={[{ value: 'auto', label: 'Automatic' }, { value: 'custom', label: 'Custom' }]} />
        {nav.mode === 'auto' ? (
          <p className="mt-2 text-[11.5px] leading-relaxed text-ink-400">The menu lists every page that’s shown in navigation, in page order. Add, rename or reorder pages and it updates everywhere.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {nav.items.map((it, i) => (
              <div key={it.id} className="rounded-lg border border-white/[0.06] bg-ink-800 p-2">
                <div className="mb-1.5 flex items-center gap-1">
                  <input className="field h-7" value={it.label} onChange={(e) => update('Edit menu item', (d) => { d.navigation.items[i].label = e.target.value; }, { coalesce: `nav-${it.id}` })} />
                  <button className="grid h-7 w-6 place-items-center text-ink-300 hover:text-white disabled:opacity-30" disabled={i === 0} onClick={() => update('Reorder menu', (d) => { const [x] = d.navigation.items.splice(i, 1); d.navigation.items.splice(i - 1, 0, x); })}><ArrowUp size={12} /></button>
                  <button className="grid h-7 w-6 place-items-center text-ink-300 hover:text-white disabled:opacity-30" disabled={i === nav.items.length - 1} onClick={() => update('Reorder menu', (d) => { const [x] = d.navigation.items.splice(i, 1); d.navigation.items.splice(i + 1, 0, x); })}><ArrowDown size={12} /></button>
                  <button className="grid h-7 w-6 place-items-center text-ink-300 hover:text-danger" onClick={() => update('Remove menu item', (d) => { d.navigation.items.splice(i, 1); })}><X size={13} /></button>
                </div>
                <LinkField value={it.link} onChange={(link) => update('Edit menu link', (d) => { d.navigation.items[i].link = link; })} />
              </div>
            ))}
            <Button size="sm" variant="secondary" className="w-full" icon={<Plus size={13} />} onClick={() => update('Add menu item', (d) => { d.navigation.items.push({ id: uid(), label: 'New link', link: { type: 'url', url: 'https://' } }); })}>Add menu item</Button>
          </div>
        )}
      </div>
    </div>
  );
}
