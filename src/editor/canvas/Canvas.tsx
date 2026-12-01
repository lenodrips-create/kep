import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronUp, ChevronDown, Copy, Trash2, GripVertical, Plus, Bold, Italic, Underline, Strikethrough, Link2, Highlighter, RemoveFormatting } from 'lucide-react';
import { DEVICE_WIDTH } from '@shared/types';
import { COMPONENTS } from '@shared/components';
import { findNode, getPage, updateProps, updateStyles } from '@shared/ops';
import { sanitizeRichText } from '@shared/util';
import { useEditor, useCurrentPage } from '../store';
import { frame, SKELETON } from './frame';
import { beginDrag } from './dnd';
import { deleteElement, duplicateElement, moveElement, selectParent, handleShortcut } from '../actions';
import { pickAsset } from '../panels/AssetManager';
import { openSectionPicker } from '../panels/AddPanel';
import { cn } from '../../lib/utils';
import { promptDialog } from '../../ui/modal';

const RICH_TYPES = new Set(['heading', 'text', 'button']);
const MULTILINE_KEYS = /(description|quote|answer|tagline|text)$/;

export default function Canvas() {
  const project = useEditor((s) => s.project);
  const page = useCurrentPage();
  const breakpoint = useEditor((s) => s.breakpoint);
  const zoom = useEditor((s) => s.zoom);
  const setZoom = useEditor((s) => s.setZoom);
  const scrollRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [area, setArea] = useState({ w: 1000, h: 700 });
  const [ready, setReady] = useState(false);
  const [fit, setFit] = useState(true);

  // measure available canvas area
  useLayoutEffect(() => {
    const el = scrollRef.current!;
    const ro = new ResizeObserver(() => setArea({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pad = 40;
  const frameW = breakpoint === 'desktop' ? Math.max(1280, Math.floor((area.w - pad * 2) / zoom)) : DEVICE_WIDTH[breakpoint];
  const frameH = Math.max(400, Math.round((area.h - pad * 2) / zoom));

  // auto-fit zoom
  useEffect(() => {
    if (!fit) return;
    const target = Math.min(1, (area.w - pad * 2) / (breakpoint === 'desktop' ? 1280 : DEVICE_WIDTH[breakpoint] + 0));
    if (Math.abs(target - zoom) > 0.01) setZoom(Math.max(0.25, Math.floor(target * 100) / 100));
  }, [fit, area.w, breakpoint]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onFit = () => setFit(true);
    const onManual = () => setFit(false);
    window.addEventListener('kep:zoom-fit', onFit);
    window.addEventListener('kep:zoom-manual', onManual);
    return () => {
      window.removeEventListener('kep:zoom-fit', onFit);
      window.removeEventListener('kep:zoom-manual', onManual);
    };
  }, []);

  // iframe setup
  useEffect(() => {
    const iframe = iframeRef.current!;
    frame.attach(iframe);
    const onLoad = () => {
      frame.onReady();
      wireFrameEvents();
      setReady(true);
    };
    iframe.addEventListener('load', onLoad);
    iframe.srcdoc = SKELETON;
    return () => iframe.removeEventListener('load', onLoad);
  }, []);

  // render on change
  useEffect(() => {
    if (ready && project && page) frame.render(project, page);
  }, [ready, project, page]);

  // scroll to top when switching pages
  useEffect(() => {
    frame.win?.scrollTo(0, 0);
  }, [page?.id]);

  const onWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      setFit(false);
      setZoom(useEditor.getState().zoom * (e.deltaY > 0 ? 0.92 : 1.08));
    }
  }, [setZoom]);

  const scaledW = frameW * zoom;
  return (
    <div className="relative flex min-w-0 flex-1 flex-col bg-ink-950">
      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-auto" onWheel={onWheel} onMouseDown={(e) => { if (e.target === e.currentTarget) useEditor.getState().select(null); }}>
        <div className="flex min-h-full min-w-full items-start justify-center" style={{ padding: pad, width: Math.max(area.w, scaledW + pad * 2) }} onMouseDown={(e) => { if (e.target === e.currentTarget) useEditor.getState().select(null); }}>
          <div className="relative shrink-0" style={{ width: scaledW, height: frameH * zoom }}>
            {breakpoint !== 'desktop' && <div className="absolute -top-6 left-0 text-[11px] font-medium text-ink-400">{breakpoint === 'tablet' ? 'Tablet' : 'Mobile'} · {frameW}px</div>}
            <div className={cn('absolute left-0 top-0 origin-top-left overflow-hidden bg-white shadow-[0_0_0_1px_rgba(255,255,255,.06),0_30px_80px_-20px_rgba(0,0,0,.7)]', breakpoint !== 'desktop' && 'rounded-[6px]')} style={{ width: frameW, height: frameH, transform: `scale(${zoom})` }}>
              <iframe ref={iframeRef} title="Canvas" className="block border-0" style={{ width: frameW, height: frameH }} data-testid="canvas-frame" />
              <Overlay frameW={frameW} />
            </div>
          </div>
        </div>
      </div>
      <Breadcrumb />
    </div>
  );
}

// ---------------------------------------------------------------------------
// iframe events: hover, select, inline editing, shortcuts
// ---------------------------------------------------------------------------

function wireFrameEvents() {
  const doc = frame.doc!;
  const win = frame.win!;
  const st = useEditor.getState;

  doc.addEventListener('mousemove', (e) => {
    if (st().dragging) return;
    const el = (e.target as HTMLElement).closest?.('[data-kid]') as HTMLElement | null;
    st().hover(el?.dataset.kid ?? null);
  });
  doc.addEventListener('mouseleave', () => st().hover(null));

  doc.addEventListener('mousedown', (e) => {
    const t = e.target as HTMLElement;
    if (frame.editingEl && !frame.editingEl.contains(t)) frame.editingEl.blur();
  }, true);

  doc.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (frame.editingEl && frame.editingEl.contains(t)) return;
    const toggle = t.closest('.c-navbar__toggle');
    if (toggle) {
      e.preventDefault();
      toggle.closest('.c-navbar')?.classList.toggle('is-open');
      setTimeout(() => frame.emitLayout(), 30);
      return;
    }
    if (!t.closest('summary')) e.preventDefault();
    const pageLink = t.closest('[data-kpage]') as HTMLElement | null;
    if (pageLink && (e.metaKey || e.ctrlKey)) {
      st().setPage(pageLink.dataset.kpage!);
      return;
    }
    const el = t.closest('[data-kid]') as HTMLElement | null;
    st().select(el?.dataset.kid ?? null);
    if (st().rightTab !== 'design' && el) st().set({ rightTab: 'design' });
  }, true);

  doc.addEventListener('dblclick', (e) => {
    const t = e.target as HTMLElement;
    const nodeEl = t.closest('[data-kid]') as HTMLElement | null;
    if (!nodeEl) return;
    const id = nodeEl.dataset.kid!;
    const type = nodeEl.dataset.ktype!;
    if (type === 'image') {
      e.preventDefault();
      pickAsset('image').then((src) => {
        if (src) st().update('Replace image', (d) => { updateProps(d, id, { src }); });
      });
      return;
    }
    const kpEl = (t.closest('[data-kp]') as HTMLElement | null) || (nodeEl.matches('[data-kp]') ? nodeEl : (nodeEl.querySelector(':scope > [data-kp]') as HTMLElement | null));
    if (kpEl && nodeEl.contains(kpEl)) {
      e.preventDefault();
      startEditing(id, type, kpEl);
    }
  });

  doc.addEventListener('submit', (e) => e.preventDefault(), true);
  doc.addEventListener('dragstart', (e) => e.preventDefault());
  win.addEventListener('keydown', (e) => handleShortcut(e));
}

function startEditing(nodeId: string, type: string, el: HTMLElement) {
  const st = useEditor.getState;
  if (frame.editingEl) frame.editingEl.blur();
  const path = el.dataset.kp || 'text';
  const rich = path === 'text' && RICH_TYPES.has(type);
  const multiline = rich ? type === 'text' : MULTILINE_KEYS.test(path);
  const original = el.innerHTML;
  frame.editingEl = el;
  el.contentEditable = 'true';
  el.spellcheck = true;
  st().set({ editingId: nodeId, selectedId: nodeId });
  el.focus();
  const sel = frame.win!.getSelection();
  const range = frame.doc!.createRange();
  range.selectNodeContents(el);
  sel?.removeAllRanges();
  sel?.addRange(range);

  let cancelled = false;
  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      cancelled = true;
      el.innerHTML = original;
      el.blur();
    } else if (e.key === 'Enter' && !e.shiftKey && !multiline) {
      e.preventDefault();
      el.blur();
    } else if ((e.metaKey || e.ctrlKey) && ['b', 'i', 'u'].includes(e.key.toLowerCase()) && !rich) {
      e.preventDefault();
    }
  };
  const onInput = () => frame.emitLayout();
  const onPaste = (e: ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain') || '';
    frame.doc!.execCommand('insertText', false, text);
  };
  const onBlur = () => {
    el.removeEventListener('keydown', onKey);
    el.removeEventListener('blur', onBlur);
    el.removeEventListener('input', onInput);
    el.removeEventListener('paste', onPaste);
    el.contentEditable = 'false';
    el.removeAttribute('contenteditable');
    frame.editingEl = null;
    st().set({ editingId: null });
    if (cancelled) return;
    const value = rich ? sanitizeRichText(el.innerHTML) : el.innerText.replace(/ /g, ' ').replace(/\n$/, '');
    const project = st().project!;
    const loc = findNode(project, nodeId);
    if (!loc) return;
    const current = path.split('.').reduce((a: any, k) => (a == null ? a : a[k]), loc.node.props);
    if ((current ?? '') === value) {
      // force a re-render to normalize the DOM
      const page = getPage(project, st().pageId);
      frame.render(project, page);
      return;
    }
    st().update('Edit text', (d) => {
      updateProps(d, nodeId, { [path]: value });
    });
  };
  el.addEventListener('keydown', onKey);
  el.addEventListener('blur', onBlur);
  el.addEventListener('input', onInput);
  el.addEventListener('paste', onPaste);
}

// ---------------------------------------------------------------------------
// Overlay: hover/selection outlines, toolbar, resize handles, drop indicator
// ---------------------------------------------------------------------------

function useLayoutTick() {
  const [, setTick] = useState(0);
  const tickStore = useEditor((s) => s.layoutTick);
  useEffect(() => frame.onLayout(() => setTick((t) => t + 1)), []);
  return tickStore;
}

function Overlay({ frameW }: { frameW: number }) {
  useLayoutTick();
  const project = useEditor((s) => s.project);
  const selectedId = useEditor((s) => s.selectedId);
  const hoveredId = useEditor((s) => s.hoveredId);
  const editingId = useEditor((s) => s.editingId);
  const drop = useEditor((s) => s.dropIndicator);
  const dragging = useEditor((s) => s.dragging);
  const zoom = useEditor((s) => s.zoom);
  const page = useCurrentPage();
  if (!project || !page) return null;
  const inv = 1 / zoom;
  const sel = selectedId ? findNode(project, selectedId, page.id) : null;
  const selRect = sel ? frame.rect(selectedId) : null;
  const hovRect = hoveredId && hoveredId !== selectedId && !dragging ? frame.rect(hoveredId) : null;
  const hovNode = hoveredId ? findNode(project, hoveredId, page.id) : null;
  const isTop = (id: string | null) => !!id && page.elements.some((e) => e.id === id);
  const hovTop = hoveredId && isTop(hoveredId) ? hoveredId : hovNode?.path[0]?.id;
  const hovTopRect = hovTop && !dragging ? frame.rect(hovTop) : null;
  const hovTopIndex = hovTop ? page.elements.findIndex((e) => e.id === hovTop) : -1;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" data-testid="canvas-overlay">
      {hovRect && hovNode && (
        <div className="absolute border border-brand-500/80" style={{ left: hovRect.left, top: hovRect.top, width: hovRect.width, height: hovRect.height }}>
          <div className="absolute -top-[19px] left-[-1px] origin-bottom-left whitespace-nowrap rounded-t bg-brand-500/90 px-1.5 py-[2px] text-[10.5px] font-medium leading-none text-white" style={{ transform: `scale(${inv})` }}>
            {hovNode.node.name || COMPONENTS[hovNode.node.type]?.label}
          </div>
        </div>
      )}
      {hovTopRect && hovTopIndex >= 0 && !editingId && page.elements[hovTopIndex]?.type !== 'footer' && (
        <button
          className="pointer-events-auto absolute flex -translate-x-1/2 items-center gap-1 rounded-full bg-brand-500 px-2.5 py-1 text-[11px] font-semibold text-white opacity-90 shadow-lg shadow-black/30 hover:opacity-100"
          style={{ left: Math.min(frameW / 2, hovTopRect.left + hovTopRect.width / 2), top: hovTopRect.bottom - 13 * inv, transform: `translateX(-50%) scale(${inv})`, transformOrigin: 'center' }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => openSectionPicker(hovTopIndex + 1)}
          title="Add a section below"
        >
          <Plus size={12} strokeWidth={2.6} /> Add section
        </button>
      )}
      {selRect && sel && (
        <SelectionBox rect={selRect} node={sel.node} hasParent={!!sel.parent} zoom={zoom} editing={editingId === sel.node.id} frameW={frameW} />
      )}
      {drop && (
        <div className={cn('absolute', drop.box ? 'rounded-md border-2 border-dashed border-brand-500 bg-brand-500/10' : 'rounded-full bg-brand-500 shadow-[0_0_0_2px_rgba(255,255,255,.8)]')} style={{ left: drop.x, top: drop.y, width: Math.max(drop.w, 3), height: Math.max(drop.h, 3) }}>
          {drop.label && <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded bg-brand-500 px-1.5 py-0.5 text-[10.5px] font-semibold text-white" style={{ transform: `translate(-50%,-50%) scale(${inv})` }}>{drop.label}</span>}
        </div>
      )}
      {editingId && <TextToolbar />}
    </div>
  );
}

function SelectionBox({ rect, node, hasParent, zoom, editing, frameW }: { rect: DOMRect; node: { id: string; type: string; name?: string }; hasParent: boolean; zoom: number; editing: boolean; frameW: number }) {
  const inv = 1 / zoom;
  const label = node.name || COMPONENTS[node.type]?.label || node.type;
  const toolbarTop = rect.top < 30 * inv ? rect.bottom + 4 : rect.top - 28 * inv;
  const toolbarRight = Math.max(0, frameW - rect.right);
  const resizableW = !['section', 'navbar', 'footer', 'column'].includes(node.type);
  const heightProp = ['image', 'video', 'map', 'spacer', 'divider'].includes(node.type) ? 'height' : 'minHeight';
  return (
    <>
      <div className={cn('absolute', editing ? 'border-2 border-brand-400/70' : 'border-2 border-brand-500')} style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }} data-testid="selection-box" />
      {!editing && (
        <>
          <div
            className="pointer-events-auto absolute flex origin-top-left cursor-grab items-center gap-1 rounded-md bg-brand-500 px-1.5 py-[3px] text-[11px] font-semibold text-white shadow-md active:cursor-grabbing"
            style={{ left: rect.left, top: toolbarTop, transform: `scale(${inv})` }}
            onPointerDown={(e) => beginDrag(e, { kind: 'move', id: node.id }, { label: `Move ${label}` })}
            title="Drag to move"
            data-testid="drag-handle"
          >
            <GripVertical size={12} /> {label}
          </div>
          <div className="pointer-events-auto absolute flex origin-top-right items-center rounded-md border border-white/10 bg-ink-750/95 p-0.5 text-ink-100 shadow-lg shadow-black/40" style={{ right: toolbarRight, top: toolbarTop, transform: `scale(${inv})` }} onMouseDown={(e) => e.stopPropagation()}>
            {hasParent && <ToolBtn label="Select parent (Esc)" onClick={selectParent}><ArrowUp size={13} /></ToolBtn>}
            <ToolBtn label="Move up (Alt+↑)" onClick={() => moveElement(-1)}><ChevronUp size={14} /></ToolBtn>
            <ToolBtn label="Move down (Alt+↓)" onClick={() => moveElement(1)}><ChevronDown size={14} /></ToolBtn>
            <ToolBtn label="Duplicate" onClick={() => duplicateElement()}><Copy size={13} /></ToolBtn>
            <ToolBtn label="Delete" danger onClick={() => deleteElement()}><Trash2 size={13} /></ToolBtn>
          </div>
          {resizableW && <ResizeHandle node={node} axis="x" rect={rect} zoom={zoom} />}
          <ResizeHandle node={node} axis="y" rect={rect} zoom={zoom} prop={heightProp} />
          {resizableW && <ResizeHandle node={node} axis="xy" rect={rect} zoom={zoom} prop={heightProp} />}
        </>
      )}
    </>
  );
}

function ToolBtn({ label, onClick, children, danger }: { label: string; onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button title={label} aria-label={label} onClick={onClick} className={cn('grid h-6 w-6 place-items-center rounded', danger ? 'hover:bg-danger/20 hover:text-danger' : 'hover:bg-white/10')}>
      {children}
    </button>
  );
}

function ResizeHandle({ node, axis, rect, zoom, prop = 'minHeight' }: { node: { id: string; type: string }; axis: 'x' | 'y' | 'xy'; rect: DOMRect; zoom: number; prop?: string }) {
  const [size, setSize] = useState<string | null>(null);
  const inv = 1 / zoom;
  const s = 8 * inv;
  const style: React.CSSProperties =
    axis === 'x' ? { left: rect.right - s / 2, top: rect.top + rect.height / 2 - s * 1.5, width: s, height: s * 3, cursor: 'ew-resize' }
    : axis === 'y' ? { left: rect.left + rect.width / 2 - s * 1.5, top: rect.bottom - s / 2, width: s * 3, height: s, cursor: 'ns-resize' }
    : { left: rect.right - s / 2, top: rect.bottom - s / 2, width: s, height: s, cursor: 'nwse-resize' };
  const onDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const sy = e.clientY;
    const w0 = rect.width;
    const h0 = rect.height;
    const parentW = frame.el(node.id)?.parentElement?.getBoundingClientRect().width || w0;
    const key = `resize-${node.id}-${axis}`;
    const move = (ev: PointerEvent) => {
      const st = useEditor.getState();
      const dx = (ev.clientX - sx) / st.zoom;
      const dy = (ev.clientY - sy) / st.zoom;
      const styles: Record<string, string | null> = {};
      let label = '';
      if (axis !== 'y') {
        const w = Math.max(20, Math.round(w0 + dx));
        styles.width = ev.shiftKey ? `${Math.min(100, Math.round((w / parentW) * 100))}%` : `${w}px`;
        styles.maxWidth = '100%';
        label = styles.width;
      }
      if (axis !== 'x') {
        const h = Math.max(8, Math.round(h0 + dy));
        styles[prop] = `${h}px`;
        if (prop === 'height') styles.aspectRatio = 'auto';
        label = label ? `${label} × ${h}px` : `${h}px`;
      }
      setSize(label);
      const state = st.styleState === 'hover' ? 'desktop' : st.breakpoint;
      st.update('Resize', (d) => { updateStyles(d, node.id, state, styles); }, { coalesce: key });
    };
    const up = (ev: PointerEvent) => {
      target.releasePointerCapture(ev.pointerId);
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', up);
      setSize(null);
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
  };
  return (
    <>
      <div className="pointer-events-auto absolute rounded-full border border-brand-500 bg-white shadow" style={style} onPointerDown={onDown} title={axis === 'x' ? 'Drag to resize width (Shift for %)' : axis === 'y' ? 'Drag to resize height' : 'Drag to resize'} data-testid={`resize-${axis}`} />
      {size && <div className="absolute origin-top-left rounded bg-ink-900 px-1.5 py-0.5 text-[11px] font-medium text-white" style={{ left: rect.right + 6 * inv, top: rect.bottom + 6 * inv, transform: `scale(${inv})` }}>{size}</div>}
    </>
  );
}

function TextToolbar() {
  const editingId = useEditor((s) => s.editingId);
  const project = useEditor((s) => s.project);
  const zoom = useEditor((s) => s.zoom);
  const el = frame.editingEl;
  if (!el || !editingId || !project) return null;
  const node = findNode(project, editingId)?.node;
  const rich = (el.dataset.kp || 'text') === 'text' && !!node && RICH_TYPES.has(node.type);
  if (!rich) return null;
  const r = el.getBoundingClientRect();
  const inv = 1 / zoom;
  const exec = (cmd: string, value?: string) => {
    frame.doc!.execCommand(cmd, false, value);
    el.focus();
  };
  return (
    <div className="pointer-events-auto absolute flex origin-bottom-left items-center gap-0.5 rounded-lg border border-white/10 bg-ink-750 p-1 text-ink-100 shadow-xl shadow-black/40" style={{ left: r.left, top: r.top - 40 * inv, transform: `scale(${inv})` }} onMouseDown={(e) => e.preventDefault()} data-testid="text-toolbar">
      <ToolBtn label="Bold" onClick={() => exec('bold')}><Bold size={13} /></ToolBtn>
      <ToolBtn label="Italic" onClick={() => exec('italic')}><Italic size={13} /></ToolBtn>
      <ToolBtn label="Underline" onClick={() => exec('underline')}><Underline size={13} /></ToolBtn>
      <ToolBtn label="Strikethrough" onClick={() => exec('strikeThrough')}><Strikethrough size={13} /></ToolBtn>
      <ToolBtn label="Highlight (accent color)" onClick={() => {
        const sel = frame.win!.getSelection();
        if (!sel || sel.isCollapsed) return;
        const text = sel.toString();
        exec('insertHTML', `<mark>${text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)}</mark>`);
      }}><Highlighter size={13} /></ToolBtn>
      <ToolBtn label="Link" onClick={async () => {
        const doc = frame.doc!;
        const sel = frame.win!.getSelection();
        const range = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
        const url = await promptDialog({ title: 'Add link', label: 'URL, page file (about.html) or #anchor', placeholder: 'https://', confirmLabel: 'Add link' });
        el.focus();
        if (range) {
          sel!.removeAllRanges();
          sel!.addRange(range);
        }
        if (url) doc.execCommand('createLink', false, url);
      }}><Link2 size={13} /></ToolBtn>
      <ToolBtn label="Clear formatting" onClick={() => { exec('removeFormat'); exec('unlink'); }}><RemoveFormatting size={13} /></ToolBtn>
    </div>
  );
}

function Breadcrumb() {
  const project = useEditor((s) => s.project);
  const selectedId = useEditor((s) => s.selectedId);
  const pageId = useEditor((s) => s.pageId);
  const select = useEditor((s) => s.select);
  const page = project?.pages.find((p) => p.id === pageId);
  const loc = project && selectedId ? findNode(project, selectedId) : null;
  return (
    <div className="flex h-8 shrink-0 items-center gap-1 overflow-x-auto border-t border-white/[0.06] bg-ink-850 px-3 text-[11.5px] text-ink-300">
      <button className="rounded px-1.5 py-0.5 hover:bg-white/[0.06] hover:text-ink-100" onClick={() => select(null)}>{page?.name || 'Page'}</button>
      {loc?.path.map((n) => (
        <span key={n.id} className="flex items-center gap-1">
          <span className="text-ink-500">/</span>
          <button className={cn('whitespace-nowrap rounded px-1.5 py-0.5 hover:bg-white/[0.06] hover:text-ink-100', n.id === selectedId && 'text-ink-50')} onClick={() => select(n.id)} onMouseEnter={() => useEditor.getState().hover(n.id)} onMouseLeave={() => useEditor.getState().hover(null)}>
            {n.name || COMPONENTS[n.type]?.label}
          </button>
        </span>
      ))}
      {!loc && <span className="ml-2 text-ink-400">Click an element to select it · double-click text to edit · drag from the left panel to add</span>}
    </div>
  );
}
