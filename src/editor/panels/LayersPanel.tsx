import { useState } from 'react';
import { ChevronRight, Eye, EyeOff, Trash2 } from 'lucide-react';
import type { ElementNode } from '@shared/types';
import { COMPONENTS, canContain } from '@shared/components';
import { findNode, moveNode, removeNode, setNodeMeta } from '@shared/ops';
import { stripTags, truncate } from '@shared/util';
import { useEditor, useCurrentPage } from '../store';
import { componentIcon } from '../icons';
import { frame } from '../canvas/frame';
import { cn } from '../../lib/utils';
import { Empty } from '../../ui/controls';

type DropPos = { id: string; where: 'before' | 'after' | 'inside' } | null;

export default function LayersPanel() {
  const page = useCurrentPage();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [drag, setDrag] = useState<string | null>(null);
  const [drop, setDrop] = useState<DropPos>(null);
  if (!page) return null;
  const toggle = (id: string) => {
    const next = new Set(collapsed);
    next.has(id) ? next.delete(id) : next.add(id);
    setCollapsed(next);
  };
  const doDrop = () => {
    if (!drag || !drop || drag === drop.id) return;
    const s = useEditor.getState();
    const project = s.project!;
    const target = findNode(project, drop.id, s.pageId);
    const moving = findNode(project, drag, s.pageId);
    if (!target || !moving) return;
    let parentId: string | null;
    let index: number;
    if (drop.where === 'inside') {
      parentId = target.node.id;
      index = target.node.children?.length ?? 0;
    } else {
      parentId = target.parent?.id ?? null;
      index = target.index + (drop.where === 'after' ? 1 : 0);
    }
    s.update('Move element', (d) => {
      moveNode(d, drag, { pageId: s.pageId, parentId, index });
    }, { select: drag });
  };
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-3 pb-2 pt-3">
        <div className="panel-title">Layers · {page.name}</div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-4" onDragEnd={() => { setDrag(null); setDrop(null); }}>
        {!page.elements.length && <Empty title="Empty page">Add elements from the Add panel.</Empty>}
        {page.elements.map((n) => (
          <LayerRow key={n.id} node={n} depth={0} collapsed={collapsed} toggle={toggle} drag={drag} setDrag={setDrag} drop={drop} setDrop={setDrop} onDrop={doDrop} />
        ))}
      </div>
    </div>
  );
}

function LayerRow({ node, depth, collapsed, toggle, drag, setDrag, drop, setDrop, onDrop }: { node: ElementNode; depth: number; collapsed: Set<string>; toggle: (id: string) => void; drag: string | null; setDrag: (id: string | null) => void; drop: DropPos; setDrop: (d: DropPos) => void; onDrop: () => void }) {
  const selectedId = useEditor((s) => s.selectedId);
  const hoveredId = useEditor((s) => s.hoveredId);
  const breakpoint = useEditor((s) => s.breakpoint);
  const def = COMPONENTS[node.type];
  const Icon = componentIcon(def?.icon);
  const hasKids = !!node.children?.length;
  const open = !collapsed.has(node.id);
  const text = stripTags(node.props?.text || node.props?.logoText || '');
  const hidden = !!node.hidden?.[breakpoint];
  const isDropTarget = drop?.id === node.id;
  const dragType = drag ? findNode(useEditor.getState().project!, drag)?.node.type : null;
  return (
    <div>
      <div
        draggable
        onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', node.id); setDrag(node.id); }}
        onDragOver={(e) => {
          if (!drag || drag === node.id) return;
          e.preventDefault();
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          const rel = (e.clientY - r.top) / r.height;
          const canInside = !!def?.container && !!dragType && canContain(node.type, dragType);
          const where = canInside && rel > 0.28 && rel < 0.72 ? 'inside' : rel < 0.5 ? 'before' : 'after';
          if (drop?.id !== node.id || drop.where !== where) setDrop({ id: node.id, where });
        }}
        onDrop={(e) => { e.preventDefault(); onDrop(); setDrag(null); setDrop(null); }}
        onClick={() => { useEditor.getState().select(node.id); frame.scrollIntoView(node.id); }}
        onMouseEnter={() => useEditor.getState().hover(node.id)}
        onMouseLeave={() => useEditor.getState().hover(null)}
        className={cn(
          'group relative flex h-7 cursor-pointer select-none items-center gap-1.5 rounded-md pr-1 text-[12px]',
          selectedId === node.id ? 'bg-brand-500/20 text-white' : hoveredId === node.id ? 'bg-white/[0.05] text-ink-100' : 'text-ink-200',
          hidden && 'opacity-45',
          drag === node.id && 'opacity-40',
          isDropTarget && drop?.where === 'inside' && 'ring-1 ring-brand-500',
        )}
        style={{ paddingLeft: 6 + depth * 14 }}
        data-testid="layer-row"
      >
        {isDropTarget && drop?.where !== 'inside' && <div className={cn('absolute left-2 right-2 h-0.5 rounded bg-brand-500', drop?.where === 'before' ? 'top-0' : 'bottom-0')} />}
        <button className={cn('grid h-4 w-4 place-items-center rounded text-ink-400 hover:text-ink-100', !hasKids && 'invisible')} onClick={(e) => { e.stopPropagation(); toggle(node.id); }} aria-label="Toggle children">
          <ChevronRight size={12} className={cn('transition-transform', open && 'rotate-90')} />
        </button>
        <Icon size={13} className="shrink-0 text-ink-300" />
        <span className="max-w-[62%] shrink-0 truncate">{node.name || def?.label || node.type}</span>
        {text && <span className="min-w-0 truncate text-ink-400">{truncate(text, 28)}</span>}
        <div className="ml-auto flex shrink-0 items-center opacity-0 group-hover:opacity-100">
          <button title={hidden ? `Show on ${breakpoint}` : `Hide on ${breakpoint}`} className="grid h-5 w-5 place-items-center rounded text-ink-300 hover:bg-white/10 hover:text-white" onClick={(e) => { e.stopPropagation(); useEditor.getState().update(hidden ? 'Show element' : 'Hide element', (d) => { setNodeMeta(d, node.id, { hidden: { [breakpoint]: !hidden } }); }); }}>
            {hidden ? <EyeOff size={12} /> : <Eye size={12} />}
          </button>
          <button title="Delete" className="grid h-5 w-5 place-items-center rounded text-ink-300 hover:bg-danger/20 hover:text-danger" onClick={(e) => { e.stopPropagation(); useEditor.getState().update('Delete element', (d) => { removeNode(d, node.id); }); }}>
            <Trash2 size={12} />
          </button>
        </div>
      </div>
      {hasKids && open && node.children!.map((c) => <LayerRow key={c.id} node={c} depth={depth + 1} collapsed={collapsed} toggle={toggle} drag={drag} setDrag={setDrag} drop={drop} setDrop={setDrop} onDrop={onDrop} />)}
    </div>
  );
}
