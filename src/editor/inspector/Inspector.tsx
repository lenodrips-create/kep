import { useEffect, useState } from 'react';
import { Copy, Trash2, Monitor, Tablet, Smartphone, MousePointer2, FileCode2 } from 'lucide-react';
import type { Breakpoint, ElementNode } from '@shared/types';
import { COMPONENTS, type FieldDef } from '@shared/components';
import { findNode, setNodeMeta, updatePage, updateProps, updateStyles } from '@shared/ops';
import { camelToKebab } from '@shared/util';
import { parseDeclarations } from '@shared/styles';
import { renderNode, pageFileName } from '@shared/render';
import { useEditor, useCurrentPage, useSelectedNode } from '../store';
import { componentIcon } from '../icons';
import StyleControls, { Group } from './StyleControls';
import { ColorInput, FieldLabel, IconInput, ImageInput, LinkField, ListInput, NetworkInput, TextInput } from './fields';
import { deleteElement, duplicateElement } from '../actions';
import { PageSettingsFields } from '../panels/PagesPanel';
import { cn, copyText } from '../../lib/utils';
import { Button, Segmented, Select, Toggle } from '../../ui/controls';
import { toast } from '../../ui/toast';

type Tab = 'content' | 'design' | 'advanced';

export default function Inspector() {
  const node = useSelectedNode();
  const [tab, setTab] = useState<Tab>('content');
  const def = node ? COMPONENTS[node.type] : null;
  useEffect(() => {
    if (node && def && !def.fields.length && tab === 'content') setTab('design');
  }, [node?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!node || !def) return <PageInspector />;
  const Icon = componentIcon(def.icon);
  const hasContent = def.fields.length > 0;
  const activeTab = !hasContent && tab === 'content' ? 'design' : tab;
  return (
    <div className="flex h-full flex-col" data-testid="inspector">
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 py-2.5">
        <div className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-brand-500/15 text-brand-300"><Icon size={14} /></div>
        <div className="min-w-0 flex-1">
          <input
            className="w-full truncate bg-transparent text-[13px] font-semibold text-ink-50 outline-none placeholder:text-ink-50"
            value={node.name || ''}
            placeholder={def.label}
            onChange={(e) => useEditor.getState().update('Rename element', (d) => { setNodeMeta(d, node.id, { name: e.target.value }); }, { coalesce: `name-${node.id}` })}
            title="Rename (shown in the layers panel)"
          />
          <div className="text-[10.5px] text-ink-400">{def.description}</div>
        </div>
        <button className="grid h-7 w-7 place-items-center rounded-md text-ink-300 hover:bg-white/[0.06] hover:text-white" title="Duplicate" onClick={() => duplicateElement(node.id)}><Copy size={14} /></button>
        <button className="grid h-7 w-7 place-items-center rounded-md text-ink-300 hover:bg-danger/15 hover:text-danger" title="Delete" onClick={() => deleteElement(node.id)}><Trash2 size={14} /></button>
      </div>
      <div className="flex gap-1 border-b border-white/[0.06] px-3 py-2">
        <Segmented
          className="flex-1"
          value={activeTab}
          onChange={setTab}
          options={[...(hasContent ? [{ value: 'content' as Tab, label: 'Content' }] : []), { value: 'design' as Tab, label: 'Design' }, { value: 'advanced' as Tab, label: 'Advanced' }]}
        />
      </div>
      {activeTab === 'design' && <StateBar />}
      <div className="min-h-0 flex-1 overflow-y-auto" key={node.id}>
        {activeTab === 'content' && <ContentFields node={node} />}
        {activeTab === 'design' && <StyleControls node={node} />}
        {activeTab === 'advanced' && <AdvancedFields node={node} />}
      </div>
    </div>
  );
}

function StateBar() {
  const breakpoint = useEditor((s) => s.breakpoint);
  const styleState = useEditor((s) => s.styleState);
  const s = useEditor.getState;
  return (
    <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 py-2">
      <Segmented size="sm" className="flex-1" value={breakpoint} onChange={(v) => s().setBreakpoint(v as Breakpoint)} options={[
        { value: 'desktop', label: <Monitor size={13} />, title: 'Desktop styles (all screens)' },
        { value: 'tablet', label: <Tablet size={13} />, title: 'Tablet overrides (≤ 991px)' },
        { value: 'mobile', label: <Smartphone size={13} />, title: 'Mobile overrides (≤ 767px)' },
      ]} />
      <Segmented size="sm" value={styleState} onChange={(v) => s().set({ styleState: v as 'normal' | 'hover' })} options={[{ value: 'normal', label: 'Normal' }, { value: 'hover', label: <span className="flex items-center gap-1"><MousePointer2 size={11} />Hover</span> }]} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Content (component props)
// ---------------------------------------------------------------------------

function ContentFields({ node }: { node: ElementNode }) {
  const def = COMPONENTS[node.type];
  const update = useEditor((s) => s.update);
  const setProp = (key: string, value: unknown) => update(`Edit ${key}`, (d) => { updateProps(d, node.id, { [key]: value }); }, { coalesce: `${node.id}-${key}` });
  return (
    <div className="space-y-4 p-3">
      {def.fields.map((f) => (
        <div key={f.key}>
          {!['toggle'].includes(f.type) && <FieldLabel help={f.help}>{f.label}</FieldLabel>}
          <PropField field={f} value={node.props[f.key]} onChange={(v) => setProp(f.key, v)} node={node} />
        </div>
      ))}
      {['heading', 'text'].includes(node.type) && <p className="text-[11px] leading-relaxed text-ink-400">Tip: double-click the text on the canvas to edit it in place with bold, italic, links and highlights.</p>}
    </div>
  );
}

function PropField({ field: f, value, onChange, node }: { field: FieldDef; value: any; onChange: (v: any) => void; node?: ElementNode }) {
  switch (f.type) {
    case 'text':
    case 'url':
      return <TextInput value={value ?? ''} placeholder={f.placeholder} onChange={onChange} testId={`prop-${f.key}`} />;
    case 'textarea':
      return <TextInput multiline rows={3} value={value ?? ''} placeholder={f.placeholder} onChange={onChange} />;
    case 'richtext':
      return <TextInput multiline rows={3} value={value ?? ''} onChange={onChange} testId={`prop-${f.key}`} />;
    case 'code':
      return <TextInput multiline rows={10} mono value={value ?? ''} onChange={onChange} />;
    case 'number':
      return <input type="number" className="field" min={f.min} max={f.max} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />;
    case 'select':
      return <Select value={String(value ?? '')} onChange={onChange} options={f.options || []} />;
    case 'toggle':
      return <Toggle checked={!!value} onChange={onChange} label={f.label} />;
    case 'image':
      return <ImageInput value={value || ''} onChange={onChange} />;
    case 'video':
      return <ImageInput kind="video" value={value || ''} onChange={onChange} />;
    case 'link':
      return <LinkField value={value} onChange={onChange} />;
    case 'color':
      return <ColorInput value={value || undefined} onChange={(v) => onChange(v || '')} allowGradient />;
    case 'icon':
      return <IconInput value={value || ''} onChange={onChange} allowNone={node?.type === 'button'} />;
    case 'network':
      return <NetworkInput value={value || 'instagram'} onChange={onChange} />;
    case 'list':
      return (
        <ListInput
          items={value || []}
          itemLabel={f.itemLabel}
          newItem={f.newItem}
          onChange={onChange}
          renderItem={(item, _i, set) =>
            (f.itemFields || []).map((sub) => (
              <div key={sub.key}>
                {sub.type !== 'toggle' && <FieldLabel>{sub.label}</FieldLabel>}
                <PropField field={sub} value={item?.[sub.key]} onChange={(v) => set({ [sub.key]: v })} />
              </div>
            ))
          }
        />
      );
    case 'columns-layout':
      return node ? <ColumnsLayout node={node} /> : null;
    case 'grid-columns':
      return node ? <GridColumnsField node={node} /> : null;
    default:
      return null;
  }
}

const COLUMN_LAYOUTS: { label: string; cols: number[] }[] = [
  { label: '1 : 1', cols: [1, 1] },
  { label: '1 : 2', cols: [1, 2] },
  { label: '2 : 1', cols: [2, 1] },
  { label: '1 : 1 : 1', cols: [1, 1, 1] },
  { label: '1 : 2 : 1', cols: [1, 2, 1] },
  { label: '4 cols', cols: [1, 1, 1, 1] },
];

function ColumnsLayout({ node }: { node: ElementNode }) {
  const update = useEditor((s) => s.update);
  const current = node.styles.desktop?.gridTemplateColumns || '';
  const apply = (cols: number[]) =>
    update('Column layout', (d) => {
      const loc = findNode(d, node.id)!;
      const n = loc.node;
      n.styles.desktop = { ...(n.styles.desktop || {}), gridTemplateColumns: cols.map((c) => `${c}fr`).join(' ') };
      n.styles.mobile = { ...(n.styles.mobile || {}), gridTemplateColumns: '1fr' };
      n.children ||= [];
      while (n.children.length < cols.length) n.children.push({ id: Math.random().toString(36).slice(2, 10), type: 'column', props: {}, styles: {}, children: [] });
      if (n.children.length > cols.length) {
        const extra = n.children.splice(cols.length);
        const last = n.children[n.children.length - 1];
        last.children = [...(last.children || []), ...extra.flatMap((c) => c.children || [])];
      }
    });
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {COLUMN_LAYOUTS.map((l) => {
        const active = current === l.cols.map((c) => `${c}fr`).join(' ');
        return (
          <button key={l.label} onClick={() => apply(l.cols)} className={cn('flex h-12 flex-col items-center justify-center gap-1 rounded-md border', active ? 'border-brand-500 bg-brand-500/10' : 'border-white/[0.07] hover:border-white/20')}>
            <div className="flex h-4 w-14 gap-0.5">{l.cols.map((c, i) => <span key={i} className="rounded-sm bg-ink-300/60" style={{ flex: c }} />)}</div>
            <span className="text-[10.5px] text-ink-300">{l.label}</span>
          </button>
        );
      })}
      <p className="col-span-3 text-[11px] text-ink-400">Columns stack vertically on phones. Fine-tune widths per device in Design → Layout.</p>
    </div>
  );
}

function GridColumnsField({ node }: { node: ElementNode }) {
  const breakpoint = useEditor((s) => s.breakpoint);
  const update = useEditor((s) => s.update);
  const value = node.styles[breakpoint]?.gridTemplateColumns || (breakpoint !== 'desktop' ? node.styles.tablet?.gridTemplateColumns || node.styles.desktop?.gridTemplateColumns : '') || '';
  const m = /repeat\((\d+)/.exec(value);
  const count = m ? Number(m[1]) : value.includes('1fr') ? 1 : 3;
  return (
    <div>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <button key={n} onClick={() => update('Grid columns', (d) => { updateStyles(d, node.id, breakpoint, { gridTemplateColumns: n === 1 ? 'minmax(0, 1fr)' : `repeat(${n}, minmax(0, 1fr))` }); })} className={cn('h-8 flex-1 rounded-md border text-[12px]', count === n ? 'border-brand-500 bg-brand-500/20 text-white' : 'border-white/[0.07] text-ink-300 hover:text-white')}>{n}</button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-ink-400">Editing columns for <b className="text-ink-200">{breakpoint}</b>. Switch device to set different counts on tablet and mobile.</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Advanced: anchor, classes, animation, visibility, element CSS, HTML
// ---------------------------------------------------------------------------

function AdvancedFields({ node }: { node: ElementNode }) {
  const update = useEditor((s) => s.update);
  const breakpoint = useEditor((s) => s.breakpoint);
  const styleState = useEditor((s) => s.styleState);
  const project = useEditor((s) => s.project)!;
  const page = useCurrentPage()!;
  const state = styleState === 'hover' ? 'hover' : breakpoint;
  const css = Object.entries(node.styles[state] || {}).map(([k, v]) => `${camelToKebab(k)}: ${v};`).join('\n');
  const [draft, setDraft] = useState(css);
  const [error, setError] = useState('');
  useEffect(() => setDraft(css), [css]);
  const meta = (m: Parameters<typeof setNodeMeta>[2], key: string) => update('Element settings', (d) => { setNodeMeta(d, node.id, m); }, { coalesce: `${node.id}-${key}` });
  const applyCss = () => {
    const { styles, rejected } = parseDeclarations(draft);
    if (rejected.length) {
      setError(`Ignored: ${rejected.join(', ')}`);
    } else setError('');
    update('Edit element CSS', (d) => { updateStyles(d, node.id, state, styles as any, 'replace'); });
  };
  const html = renderNode(node, { mode: 'export', project, page, resolveAsset: (s) => s, pageHref: (p) => pageFileName(p) });
  return (
    <div>
      <Group title="Identity">
        <div>
          <FieldLabel help="lets links jump here, e.g. #pricing">Anchor ID</FieldLabel>
          <TextInput value={node.anchor || ''} placeholder="e.g. pricing" onChange={(v) => meta({ anchor: v }, 'anchor')} />
        </div>
        <div>
          <FieldLabel>CSS classes</FieldLabel>
          <TextInput value={node.className || ''} placeholder="my-class another-class" onChange={(v) => meta({ className: v }, 'class')} />
        </div>
        <div className="text-[11px] text-ink-400">Element id <code className="rounded bg-white/[0.05] px-1 text-ink-200">{node.id}</code> · class <code className="rounded bg-white/[0.05] px-1 text-ink-200">.n-{node.id}</code></div>
      </Group>
      <Group title="Visibility">
        {(['desktop', 'tablet', 'mobile'] as Breakpoint[]).map((bp) => (
          <Toggle key={bp} checked={!node.hidden?.[bp]} onChange={(v) => meta({ hidden: { [bp]: !v } }, `hide-${bp}`)} label={<span className="flex items-center gap-2 capitalize">{bp === 'desktop' ? <Monitor size={13} /> : bp === 'tablet' ? <Tablet size={13} /> : <Smartphone size={13} />}Show on {bp}</span>} />
        ))}
      </Group>
      <Group title="Animation">
        <Select value={node.animation || 'none'} onChange={(v) => meta({ animation: v as ElementNode['animation'] }, 'anim')} options={[{ value: 'none', label: 'None' }, { value: 'fade-up', label: 'Fade up on scroll' }, { value: 'fade-in', label: 'Fade in on scroll' }, { value: 'zoom-in', label: 'Zoom in on scroll' }, { value: 'slide-left', label: 'Slide in from right' }, { value: 'slide-right', label: 'Slide in from left' }]} />
        <p className="text-[11px] text-ink-400">Animations play in Preview and the exported site (and respect reduced-motion settings).</p>
      </Group>
      <Group title={`Element CSS · ${state}`}>
        <textarea className="field min-h-[140px] font-mono text-[11.5px]" spellCheck={false} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={'color: var(--c-primary);\nfont-size: 48px;'} data-testid="element-css" />
        {error && <div className="text-[11px] text-warn">{error}</div>}
        <div className="flex gap-1.5">
          <Button size="sm" variant="primary" onClick={applyCss} data-testid="apply-css">Apply CSS</Button>
          <Button size="sm" variant="ghost" onClick={() => setDraft(css)}>Revert</Button>
        </div>
        <p className="text-[11px] text-ink-400">Two-way synced with the Design tab. Applies to <b className="text-ink-200">{state}</b>.</p>
      </Group>
      <Group title="HTML" defaultOpen={false}>
        <pre className="max-h-56 overflow-auto rounded-md bg-ink-950 p-2 font-mono text-[10.5px] text-ink-200">{html}</pre>
        <Button size="sm" variant="secondary" icon={<FileCode2 size={13} />} onClick={async () => { await copyText(html); toast('HTML copied'); }}>Copy HTML</Button>
      </Group>
    </div>
  );
}

// ---------------------------------------------------------------------------
// When nothing is selected: page settings
// ---------------------------------------------------------------------------

function PageInspector() {
  const page = useCurrentPage();
  const update = useEditor((s) => s.update);
  if (!page) return null;
  const set = (changes: Parameters<typeof updatePage>[2], key: string) => update('Page settings', (d) => { updatePage(d, page.id, changes); }, { coalesce: `page-${page.id}-${key}` });
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-white/[0.06] px-3 py-3">
        <div className="text-[13px] font-semibold text-ink-50">{page.name}</div>
        <div className="text-[11px] text-ink-400">Page settings · select an element on the canvas to edit it</div>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
        <PageSettingsFields page={page} set={set} />
      </div>
    </div>
  );
}

