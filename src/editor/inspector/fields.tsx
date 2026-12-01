import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, ImagePlus, Plus, Trash2, X, ArrowUp, ArrowDown, Link2, RotateCcw, Upload } from 'lucide-react';
import type { LinkValue } from '@shared/types';
import { normalizeLink } from '@shared/render';
import { ICON_NAMES, iconSvg, SOCIAL_NETWORKS } from '@shared/icons';
import { THEME_COLOR_VARS, resolveThemeColor } from '@shared/theme';
import { useEditor } from '../store';
import { pickAsset } from '../panels/AssetManager';
import { resolveForBrowser } from '../../components/SitePreview';
import { cn } from '../../lib/utils';
import { Select, Toggle } from '../../ui/controls';

export function Row({ label, children, hint, set, onReset, className }: { label: ReactNode; children: ReactNode; hint?: string; set?: boolean; onReset?: () => void; className?: string }) {
  return (
    <div className={cn('flex min-h-8 items-center gap-2', className)}>
      <label className={cn('flex w-[74px] shrink-0 items-center gap-1 text-[11.5px]', set ? 'text-brand-300' : 'text-ink-300')} title={hint}>
        {set && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />}
        <span className="truncate">{label}</span>
        {set && onReset && (
          <button className="ml-auto text-ink-400 hover:text-white" onClick={onReset} title="Reset to inherited value">
            <RotateCcw size={10} />
          </button>
        )}
      </label>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function FieldLabel({ children, help }: { children: ReactNode; help?: string }) {
  return (
    <div className="mb-1 text-[11.5px] font-medium text-ink-300" title={help}>
      {children}
      {help && <span className="ml-1 font-normal text-ink-400">— {help}</span>}
    </div>
  );
}

/** Text input that commits on every keystroke but keeps local state for smooth typing. */
export function TextInput({ value, onChange, placeholder, className, multiline, rows = 3, mono, testId }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string; multiline?: boolean; rows?: number; mono?: boolean; testId?: string }) {
  const [local, setLocal] = useState(value ?? '');
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setLocal(value ?? '');
  }, [value]);
  const props = {
    value: local,
    placeholder,
    'data-testid': testId,
    onFocus: () => (focused.current = true),
    onBlur: () => {
      focused.current = false;
      setLocal(value ?? '');
    },
    onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => {
      setLocal(e.target.value);
      onChange(e.target.value);
    },
    className: cn('field', mono && 'font-mono text-[11.5px]', className),
  };
  return multiline ? <textarea rows={rows} {...props} /> : <input {...props} />;
}

const UNITS = ['px', '%', 'em', 'rem', 'vw', 'vh'];
const KEYWORDS = ['auto', 'none', 'fit-content', 'max-content', 'min-content', 'inherit', 'normal'];

/** Number + unit input with arrow-key stepping. Complex values (calc, clamp, var) are shown as text. */
export function UnitInput({ value, onChange, placeholder, units = UNITS, allowKeywords = true, min, step = 1 }: { value: string | undefined; onChange: (v: string | null) => void; placeholder?: string; units?: string[]; allowKeywords?: boolean; min?: number; step?: number }) {
  const split = (v: string | undefined): { text: string; unit: string } => {
    const raw = (v ?? '').trim();
    const m = /^(-?[\d.]+)([a-z%]*)$/i.exec(raw);
    if (m && (units.includes(m[2]) || (!m[2] && units.includes('')))) return { text: m[1], unit: m[2] };
    if (allowKeywords && KEYWORDS.includes(raw)) return { text: raw, unit: '' };
    return { text: raw, unit: units[0] ?? '' };
  };
  const [state, setState] = useState(() => split(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setState(split(value));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const isNumber = (t: string) => /^-?[\d.]+$/.test(t.trim());
  const commit = (text: string, unit = state.unit) => {
    const t = text.trim();
    if (!t) return onChange(null);
    if (isNumber(t)) return onChange(units.length ? `${t}${unit}` : t);
    onChange(t);
  };
  const stepBy = (dir: number, big: boolean) => {
    const base = isNumber(state.text) ? parseFloat(state.text) : parseFloat(placeholder || '0') || 0;
    let next = Math.round((base + dir * step * (big ? 10 : 1)) * 100) / 100;
    if (min != null) next = Math.max(min, next);
    setState({ ...state, text: String(next) });
    commit(String(next));
  };
  const showUnit = units.length > 0 && (isNumber(state.text) || !state.text);
  return (
    <div className="flex">
      <input
        className={cn('field', showUnit && 'rounded-r-none border-r-0')}
        value={state.text}
        placeholder={placeholder}
        onFocus={() => (focused.current = true)}
        onBlur={() => {
          focused.current = false;
          commit(state.text);
        }}
        onChange={(e) => setState({ ...state, text: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit(state.text);
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            stepBy(e.key === 'ArrowUp' ? 1 : -1, e.shiftKey);
          }
        }}
      />
      {showUnit && (
        <select
          className="h-8 w-[42px] shrink-0 cursor-pointer appearance-none rounded-r-md border border-white/[0.07] bg-ink-800 text-center text-[11px] text-ink-300 outline-none hover:text-ink-100"
          value={state.unit}
          onChange={(e) => {
            const u = e.target.value;
            if (KEYWORDS.includes(u)) {
              setState({ text: u, unit: '' });
              onChange(u);
              return;
            }
            setState({ ...state, unit: u });
            if (isNumber(state.text)) commit(state.text, u);
          }}
        >
          {units.map((u) => <option key={u} value={u}>{u || '–'}</option>)}
          {allowKeywords && <option disabled>──</option>}
          {allowKeywords && KEYWORDS.slice(0, 4).map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
      )}
    </div>
  );
}

/** Color input with theme swatches. Values may be hex/rgba or theme vars like var(--c-primary). */
export function ColorInput({ value, onChange, placeholder, allowGradient }: { value: string | undefined; onChange: (v: string | null) => void; placeholder?: string; allowGradient?: boolean }) {
  const theme = useEditor((s) => s.project?.theme);
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const resolved = theme ? resolveThemeColor(value || placeholder, theme) : value;
  const themeVar = THEME_COLOR_VARS.find((t) => t.cssVar === value);
  const hex = /^#[0-9a-f]{6}$/i.test(resolved || '') ? resolved! : '#000000';
  return (
    <div className="flex items-center gap-1.5">
      <button ref={btn} type="button" onClick={() => setOpen(!open)} className="checker relative h-8 w-8 shrink-0 overflow-hidden rounded-md border border-white/10" title="Pick color">
        <span className="absolute inset-0" style={{ background: resolved || 'transparent' }} />
      </button>
      <input className="field font-mono text-[11.5px]" value={themeVar ? `${themeVar.label} (theme)` : value || ''} placeholder={placeholder || 'none'} onChange={(e) => onChange(e.target.value || null)} onFocus={(e) => themeVar && e.target.select()} />
      {open && btn.current && createPortal(
        <Popover anchor={btn.current} onClose={() => setOpen(false)}>
          <div className="w-60 p-3">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-300">Theme colors</div>
            <div className="mb-3 grid grid-cols-5 gap-1.5">
              {THEME_COLOR_VARS.map((t) => (
                <button key={t.key} title={t.label} onClick={() => { onChange(t.cssVar); setOpen(false); }} className={cn('h-8 rounded-md border', value === t.cssVar ? 'border-brand-400 ring-2 ring-brand-500/50' : 'border-white/10')} style={{ background: theme?.colors[t.key] }} />
              ))}
            </div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-300">Custom</div>
            <div className="flex items-center gap-2">
              <input type="color" value={hex} onChange={(e) => onChange(e.target.value)} className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" />
              <div className="grid flex-1 grid-cols-6 gap-1">
                {['#ffffff', '#000000', '#111827', '#f3f4f6', 'transparent', 'rgba(0,0,0,0.5)'].map((c) => (
                  <button key={c} title={c} onClick={() => onChange(c)} className="checker h-6 overflow-hidden rounded border border-white/10"><span className="block h-full w-full" style={{ background: c }} /></button>
                ))}
              </div>
            </div>
            {allowGradient && (
              <>
                <div className="mb-2 mt-3 text-[11px] font-semibold uppercase tracking-wider text-ink-300">Gradients</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {['linear-gradient(135deg, var(--c-primary), var(--c-accent))', 'linear-gradient(180deg, var(--c-surface), var(--c-bg))', 'linear-gradient(135deg, #0f172a, #1e3a8a)', 'radial-gradient(circle at 30% 20%, var(--c-primary), var(--c-secondary))'].map((g) => (
                    <button key={g} onClick={() => { onChange(g); setOpen(false); }} className="h-8 rounded-md border border-white/10" style={{ background: theme ? g.replace(/var\((--c-[a-z-]+)\)/g, (m) => resolveThemeColor(m, theme) || m) : g }} />
                  ))}
                </div>
              </>
            )}
            <button className="mt-3 text-[11.5px] text-ink-300 hover:text-white" onClick={() => { onChange(null); setOpen(false); }}>Clear</button>
          </div>
        </Popover>,
        document.body,
      )}
    </div>
  );
}

export function Popover({ anchor, onClose, children }: { anchor: HTMLElement; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: -9999, left: -9999 });
  useEffect(() => {
    const r = anchor.getBoundingClientRect();
    const el = ref.current!;
    let left = r.left - el.offsetWidth - 8;
    if (left < 8) left = Math.min(window.innerWidth - el.offsetWidth - 8, r.left);
    let top = Math.min(r.top, window.innerHeight - el.offsetHeight - 8);
    if (left === r.left) top = r.bottom + 6;
    setPos({ top: Math.max(8, top), left });
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', key);
    };
  }, [anchor, onClose]);
  return (
    <div ref={ref} className="fixed z-[700] animate-pop rounded-xl border border-white/10 bg-ink-700 shadow-2xl shadow-black/60" style={pos}>
      {children}
    </div>
  );
}

export function ImageInput({ value, onChange, kind = 'image' }: { value: string; onChange: (v: string) => void; kind?: 'image' | 'video' }) {
  const assets = useEditor((s) => s.assets);
  const asset = value?.startsWith('asset:') ? assets.find((a) => a.id === value.slice(6)) : null;
  const src = resolveForBrowser(value);
  return (
    <div className="space-y-1.5">
      {kind === 'image' && value ? (
        <div className="checker group relative overflow-hidden rounded-lg border border-white/10">
          <img src={src} alt="" className="h-28 w-full object-cover" onError={(e) => ((e.target as HTMLImageElement).style.opacity = '0.2')} />
          <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/50 opacity-0 transition group-hover:opacity-100">
            <button className="rounded-md bg-white px-2.5 py-1 text-[11.5px] font-semibold text-black" onClick={async () => { const v = await pickAsset(kind); if (v) onChange(v); }}>Replace</button>
            <button className="rounded-md bg-white/15 px-2 py-1 text-[11.5px] text-white" onClick={() => onChange('')}><X size={12} /></button>
          </div>
        </div>
      ) : (
        <button onClick={async () => { const v = await pickAsset(kind); if (v) onChange(v); }} className="flex h-16 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 text-[12px] text-ink-300 hover:border-brand-500/50 hover:text-ink-100">
          {kind === 'image' ? <ImagePlus size={15} /> : <Upload size={15} />} {value ? 'Change' : `Choose ${kind}`}
        </button>
      )}
      <input className="field font-mono text-[11px]" value={asset ? `asset: ${asset.name}` : value} placeholder={kind === 'video' ? 'YouTube / Vimeo / MP4 URL' : 'Image URL or choose above'} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

const LINK_TYPES: { value: LinkValue['type']; label: string }[] = [
  { value: 'none', label: 'No link' },
  { value: 'page', label: 'Page' },
  { value: 'url', label: 'Web address' },
  { value: 'anchor', label: 'Section on page' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
];

export function LinkField({ value, onChange }: { value: unknown; onChange: (v: LinkValue) => void }) {
  const project = useEditor((s) => s.project)!;
  const link = normalizeLink(project, value);
  const anchors = useMemo(() => {
    const list: string[] = [];
    for (const p of project.pages) {
      const walk = (ns: any[]) => ns.forEach((n) => { if (n.anchor) list.push(n.anchor); if (n.children) walk(n.children); });
      walk(p.elements);
    }
    return [...new Set(list)];
  }, [project]);
  const set = (patch: Partial<LinkValue>) => onChange({ ...link, ...patch } as LinkValue);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <Link2 size={13} className="shrink-0 text-ink-400" />
        <Select value={link.type} onChange={(t) => onChange({ type: t as LinkValue['type'], ...(t === 'page' ? { pageId: project.pages[0]?.id } : {}) })} options={LINK_TYPES} />
      </div>
      {link.type === 'page' && (
        <div className="flex gap-1.5">
          <Select value={link.pageId || ''} onChange={(v) => set({ pageId: v })} options={project.pages.map((p) => ({ value: p.id, label: p.name }))} />
          {anchors.length > 0 && <Select className="w-28" value={link.anchor || ''} placeholder="Top" onChange={(v) => set({ anchor: v || undefined })} options={anchors.map((a) => ({ value: a, label: `#${a}` }))} />}
        </div>
      )}
      {link.type === 'url' && <TextInput value={link.url || ''} placeholder="https://example.com" onChange={(v) => set({ url: v })} />}
      {link.type === 'anchor' && (anchors.length ? <Select value={link.anchor || ''} placeholder="Choose section…" onChange={(v) => set({ anchor: v })} options={anchors.map((a) => ({ value: a, label: `#${a}` }))} /> : <TextInput value={link.anchor || ''} placeholder="section-id (set in Advanced → Anchor)" onChange={(v) => set({ anchor: v.replace(/^#/, '') })} />)}
      {link.type === 'email' && <TextInput value={link.email || ''} placeholder="hello@example.com" onChange={(v) => set({ email: v })} />}
      {link.type === 'phone' && <TextInput value={link.phone || ''} placeholder="+1 555 000 0000" onChange={(v) => set({ phone: v })} />}
      {link.type !== 'none' && <Toggle checked={!!link.newTab} onChange={(v) => set({ newTab: v })} label={<span className="text-[11.5px] text-ink-300">Open in new tab</span>} />}
    </div>
  );
}

export function IconInput({ value, onChange, allowNone }: { value: string; onChange: (v: string) => void; allowNone?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const btn = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={btn} onClick={() => setOpen(!open)} className="field flex items-center gap-2 text-left">
        {value && value !== 'none' ? <span className="text-ink-100 [&_svg]:h-4 [&_svg]:w-4" dangerouslySetInnerHTML={{ __html: iconSvg(value, { size: 16 }) }} /> : <span className="text-ink-400">None</span>}
        <span className="truncate">{value && value !== 'none' ? value : ''}</span>
        <ChevronDown size={12} className="ml-auto text-ink-400" />
      </button>
      {open && btn.current && createPortal(
        <Popover anchor={btn.current} onClose={() => setOpen(false)}>
          <div className="w-72 p-2.5">
            <input autoFocus className="field mb-2" placeholder="Search icons" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="grid max-h-64 grid-cols-7 gap-1 overflow-y-auto">
              {allowNone && <button onClick={() => { onChange('none'); setOpen(false); }} className="grid h-8 place-items-center rounded text-[10px] text-ink-300 hover:bg-white/10">none</button>}
              {ICON_NAMES.filter((n) => n.includes(q.toLowerCase())).map((n) => (
                <button key={n} title={n} onClick={() => { onChange(n); setOpen(false); }} className={cn('grid h-8 place-items-center rounded text-ink-200 hover:bg-white/10 hover:text-white', value === n && 'bg-brand-500/25 text-white')} dangerouslySetInnerHTML={{ __html: iconSvg(n, { size: 16 }) }} />
              ))}
            </div>
          </div>
        </Popover>,
        document.body,
      )}
    </>
  );
}

export function NetworkInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <Select value={value} onChange={onChange} options={Object.entries(SOCIAL_NETWORKS).map(([k, v]) => ({ value: k, label: v.label }))} />;
}

/** Collapsible editor for arrays of objects (pricing plans, testimonials, products…). */
export function ListInput({ items, itemLabel, renderItem, onChange, newItem, addLabel = 'Add item' }: { items: any[]; itemLabel?: string; renderItem: (item: any, index: number, set: (patch: Record<string, any>) => void) => ReactNode; onChange: (items: any[]) => void; newItem?: Record<string, any>; addLabel?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const list = Array.isArray(items) ? items : [];
  return (
    <div className="space-y-1">
      {list.map((it, i) => {
        const title = (itemLabel && typeof it?.[itemLabel] === 'string' && it[itemLabel].replace(/<[^>]+>/g, '')) || `Item ${i + 1}`;
        return (
          <div key={i} className="overflow-hidden rounded-md border border-white/[0.06] bg-ink-800">
            <div className="flex h-8 items-center gap-1 pl-2 pr-1">
              <button className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[12px] text-ink-100" onClick={() => setOpen(open === i ? null : i)}>
                <ChevronRight size={12} className={cn('shrink-0 text-ink-400 transition-transform', open === i && 'rotate-90')} />
                <span className="truncate">{title}</span>
              </button>
              <button className="grid h-6 w-5 place-items-center text-ink-400 hover:text-white disabled:opacity-30" disabled={i === 0} onClick={() => { const n = [...list]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); }} title="Move up"><ArrowUp size={11} /></button>
              <button className="grid h-6 w-5 place-items-center text-ink-400 hover:text-white disabled:opacity-30" disabled={i === list.length - 1} onClick={() => { const n = [...list]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; onChange(n); }} title="Move down"><ArrowDown size={11} /></button>
              <button className="grid h-6 w-5 place-items-center text-ink-400 hover:text-danger" onClick={() => onChange(list.filter((_, j) => j !== i))} title="Remove"><Trash2 size={11} /></button>
            </div>
            {open === i && <div className="space-y-2.5 border-t border-white/[0.05] p-2.5">{renderItem(it, i, (patch) => onChange(list.map((x, j) => (j === i ? { ...x, ...patch } : x))))}</div>}
          </div>
        );
      })}
      <button className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-white/10 text-[12px] text-ink-300 hover:border-white/20 hover:text-white" onClick={() => { onChange([...list, JSON.parse(JSON.stringify(newItem || {}))]); setOpen(list.length); }}>
        <Plus size={12} /> {addLabel}
      </button>
    </div>
  );
}
