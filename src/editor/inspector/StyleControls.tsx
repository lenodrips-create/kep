import { useState, type ReactNode } from 'react';
import { AlignLeft, AlignCenter, AlignRight, AlignJustify, ChevronDown, ArrowRight, ArrowDown, Italic, Underline, Strikethrough, Minus } from 'lucide-react';
import type { ElementNode, StyleState } from '@shared/types';
import { COMPONENTS } from '@shared/components';
import { inheritedValue } from '@shared/styles';
import { updateStyles, updateProps } from '@shared/ops';
import { FONTS, fontStack } from '@shared/theme';
import { useEditor } from '../store';
import { ColorInput, ImageInput, Row, UnitInput } from './fields';
import { cn } from '../../lib/utils';
import { Segmented, Select } from '../../ui/controls';

const TEXTUAL = new Set(['heading', 'text', 'button', 'list', 'navbar', 'footer', 'testimonials', 'pricing', 'accordion', 'menu', 'products', 'form', 'logos', 'social', 'icon', 'card', 'container', 'column', 'section', 'grid', 'columns']);
const LAYOUT = new Set(['section', 'container', 'column', 'card', 'grid', 'columns', 'gallery', 'testimonials', 'pricing', 'products', 'menu']);

export function Group({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-white/[0.06]">
      <button className="flex h-9 w-full items-center justify-between px-3 text-left" onClick={() => setOpen(!open)}>
        <span className="panel-title">{title}</span>
        <ChevronDown size={13} className={cn('text-ink-400 transition-transform', !open && '-rotate-90')} />
      </button>
      {open && <div className="space-y-1.5 px-3 pb-3.5">{children}</div>}
    </div>
  );
}

export default function StyleControls({ node }: { node: ElementNode }) {
  const breakpoint = useEditor((s) => s.breakpoint);
  const styleState = useEditor((s) => s.styleState);
  const update = useEditor((s) => s.update);
  const state: StyleState = styleState === 'hover' ? 'hover' : breakpoint;
  const own = node.styles[state] || {};
  const get = (prop: string) => own[prop];
  const inh = (prop: string) => inheritedValue(node, state, prop);
  const set = (prop: string, value: string | null) => update(`Style ${prop}`, (d) => { updateStyles(d, node.id, state, { [prop]: value }); }, { coalesce: `${node.id}-${state}-${prop}` });
  const setMany = (styles: Record<string, string | null>, key: string) => update('Style', (d) => { updateStyles(d, node.id, state, styles); }, { coalesce: `${node.id}-${state}-${key}` });
  const field = (prop: string, label: string, el: ReactNode, hint?: string) => (
    <Row label={label} set={get(prop) !== undefined} onReset={() => set(prop, null)} hint={hint}>{el}</Row>
  );
  const unit = (prop: string, label: string, opts: { units?: string[]; placeholder?: string } = {}) => field(prop, label, <UnitInput value={get(prop)} placeholder={inh(prop) || opts.placeholder} units={opts.units} onChange={(v) => set(prop, v)} />);
  const type = node.type;
  const def = COMPONENTS[type];
  const display = get('display') || inh('display') || (['container', 'column', 'card', 'section'].includes(type) ? 'flex' : ['grid', 'columns', 'gallery'].includes(type) ? 'grid' : '');
  const isFlex = display === 'flex';
  const isGrid = display === 'grid';
  const dir = get('flexDirection') || inh('flexDirection') || 'column';
  const fontOptions = [{ value: '', label: 'Theme default' }, { value: 'var(--font-heading)', label: 'Theme heading font' }, { value: 'var(--font-body)', label: 'Theme body font' }, ...FONTS.map((f) => ({ value: fontStack(f.family), label: f.family }))];

  return (
    <div>
      {styleState === 'hover' && <div className="mx-3 mt-3 rounded-md border border-warn/25 bg-warn/[0.07] px-2.5 py-2 text-[11.5px] leading-relaxed text-warn">Editing the <b>hover</b> state — these styles apply when visitors hover this element.</div>}
      {breakpoint !== 'desktop' && styleState !== 'hover' && <div className="mx-3 mt-3 rounded-md border border-brand-500/25 bg-brand-500/[0.07] px-2.5 py-2 text-[11.5px] leading-relaxed text-brand-300">Changes apply to <b>{breakpoint}</b> and smaller. Values from larger screens show as placeholders.</div>}

      {LAYOUT.has(type) && (
        <Group title="Layout">
          {field('display', 'Display', <Segmented size="sm" value={display || 'block'} onChange={(v) => set('display', v)} options={[{ value: 'flex', label: 'Flex' }, { value: 'grid', label: 'Grid' }, { value: 'block', label: 'Block' }, { value: 'none', label: 'Hide' }]} />)}
          {isFlex && (
            <>
              {field('flexDirection', 'Direction', <Segmented size="sm" value={dir} onChange={(v) => set('flexDirection', v)} options={[{ value: 'column', label: <ArrowDown size={13} />, title: 'Vertical' }, { value: 'row', label: <ArrowRight size={13} />, title: 'Horizontal' }]} />)}
              {field('alignItems', dir === 'row' ? 'Align (V)' : 'Align (H)', <Select value={get('alignItems') || ''} placeholder={inh('alignItems') || 'stretch'} onChange={(v) => set('alignItems', v || null)} options={[{ value: 'flex-start', label: 'Start' }, { value: 'center', label: 'Center' }, { value: 'flex-end', label: 'End' }, { value: 'stretch', label: 'Stretch' }, { value: 'baseline', label: 'Baseline' }]} />)}
              {field('justifyContent', dir === 'row' ? 'Justify (H)' : 'Justify (V)', <Select value={get('justifyContent') || ''} placeholder={inh('justifyContent') || 'start'} onChange={(v) => set('justifyContent', v || null)} options={[{ value: 'flex-start', label: 'Start' }, { value: 'center', label: 'Center' }, { value: 'flex-end', label: 'End' }, { value: 'space-between', label: 'Space between' }, { value: 'space-around', label: 'Space around' }]} />)}
              {field('flexWrap', 'Wrap', <Segmented size="sm" value={get('flexWrap') || inh('flexWrap') || 'nowrap'} onChange={(v) => set('flexWrap', v)} options={[{ value: 'nowrap', label: 'No wrap' }, { value: 'wrap', label: 'Wrap' }]} />)}
            </>
          )}
          {isGrid && field('gridTemplateColumns', 'Columns', <GridColumns value={get('gridTemplateColumns') || inh('gridTemplateColumns')} onChange={(v) => set('gridTemplateColumns', v)} />)}
          {(isFlex || isGrid) && unit('gap', 'Gap', { placeholder: isGrid ? '24px' : '16px' })}
          {isGrid && field('alignItems', 'Align', <Select value={get('alignItems') || ''} placeholder="stretch" onChange={(v) => set('alignItems', v || null)} options={[{ value: 'start', label: 'Top' }, { value: 'center', label: 'Center' }, { value: 'end', label: 'Bottom' }, { value: 'stretch', label: 'Stretch' }]} />)}
          {type === 'section' && field('_overlay', 'Overlay', <ColorInput value={node.props.overlay} onChange={(v) => update('Overlay', (d) => { updateProps(d, node.id, { overlay: v || '' }); }, { coalesce: `${node.id}-overlay` })} allowGradient />, 'Tints a background image')}
        </Group>
      )}

      <Group title="Size">
        <div className="grid grid-cols-2 gap-1.5">
          <MiniUnit label="W" value={get('width')} placeholder={inh('width') || 'auto'} onChange={(v) => set('width', v)} />
          <MiniUnit label="H" value={get('height')} placeholder={inh('height') || 'auto'} onChange={(v) => set('height', v)} />
          <MiniUnit label="Min W" value={get('minWidth')} placeholder={inh('minWidth') || '–'} onChange={(v) => set('minWidth', v)} />
          <MiniUnit label="Min H" value={get('minHeight')} placeholder={inh('minHeight') || '–'} onChange={(v) => set('minHeight', v)} />
          <MiniUnit label="Max W" value={get('maxWidth')} placeholder={inh('maxWidth') || 'none'} onChange={(v) => set('maxWidth', v)} />
          <MiniUnit label="Max H" value={get('maxHeight')} placeholder={inh('maxHeight') || 'none'} onChange={(v) => set('maxHeight', v)} />
        </div>
        {['image', 'video', 'card', 'container', 'map'].includes(type) && field('aspectRatio', 'Aspect', <Select value={get('aspectRatio') || ''} placeholder={inh('aspectRatio') || 'Auto'} onChange={(v) => set('aspectRatio', v || null)} options={['auto', '1 / 1', '4 / 3', '3 / 2', '16 / 10', '16 / 9', '21 / 9', '3 / 4', '4 / 5', '9 / 16'].map((v) => ({ value: v, label: v === 'auto' ? 'Original' : v.replace(/ /g, '') }))} />, 'Crops the image to this shape')}
        {type === 'image' && (
          <>
            {field('objectFit', 'Fit', <Segmented size="sm" value={get('objectFit') || inh('objectFit') || 'cover'} onChange={(v) => set('objectFit', v)} options={[{ value: 'cover', label: 'Fill' }, { value: 'contain', label: 'Fit' }, { value: 'fill', label: 'Stretch' }]} />)}
            {field('objectPosition', 'Focus', <FocalPoint value={get('objectPosition') || inh('objectPosition') || '50% 50%'} onChange={(v) => set('objectPosition', v)} />, 'Which part of the image stays visible when cropped')}
          </>
        )}
        {LAYOUT.has(type) && field('alignSelf', 'Self align', <Select value={get('alignSelf') || ''} placeholder="auto" onChange={(v) => set('alignSelf', v || null)} options={[{ value: 'flex-start', label: 'Start' }, { value: 'center', label: 'Center' }, { value: 'flex-end', label: 'End' }, { value: 'stretch', label: 'Stretch' }]} />)}
        {field('overflow', 'Overflow', <Select value={get('overflow') || ''} placeholder={inh('overflow') || 'visible'} onChange={(v) => set('overflow', v || null)} options={[{ value: 'visible', label: 'Visible' }, { value: 'hidden', label: 'Hidden' }, { value: 'auto', label: 'Scroll' }]} />)}
      </Group>

      <Group title="Spacing">
        <BoxEditor label="Margin" prefix="margin" get={get} inh={inh} set={set} />
        <BoxEditor label="Padding" prefix="padding" get={get} inh={inh} set={set} />
        {type === 'section' && <p className="text-[11px] leading-relaxed text-ink-400">Sections keep content within the theme’s max width; left/right padding grows automatically on wide screens.</p>}
      </Group>

      {TEXTUAL.has(type) && (
        <Group title="Typography">
          {field('fontFamily', 'Font', <Select value={get('fontFamily') || ''} onChange={(v) => set('fontFamily', v || null)} options={fontOptions} />)}
          <div className="grid grid-cols-2 gap-1.5">
            <MiniUnit label="Size" value={get('fontSize')} placeholder={inh('fontSize') || 'auto'} onChange={(v) => set('fontSize', v)} units={['px', 'rem', 'em', 'vw']} />
            <div className="flex items-center gap-1">
              <span className="w-9 shrink-0 text-[10.5px] text-ink-400">Weight</span>
              <Select value={get('fontWeight') || ''} placeholder={inh('fontWeight') || '–'} onChange={(v) => set('fontWeight', v || null)} options={['300', '400', '500', '600', '700', '800', '900'].map((w) => ({ value: w, label: w }))} />
            </div>
            <MiniUnit label="Line" value={get('lineHeight')} placeholder={inh('lineHeight') || 'auto'} onChange={(v) => set('lineHeight', v)} units={['', 'px', 'em']} />
            <MiniUnit label="Letter" value={get('letterSpacing')} placeholder={inh('letterSpacing') || '0'} onChange={(v) => set('letterSpacing', v)} units={['em', 'px']} />
          </div>
          {field('color', 'Color', <ColorInput value={get('color')} placeholder={inh('color')} onChange={(v) => set('color', v)} />)}
          {field('textAlign', 'Align', <Segmented size="sm" value={get('textAlign') || inh('textAlign') || 'left'} onChange={(v) => set('textAlign', v)} options={[{ value: 'left', label: <AlignLeft size={13} />, title: 'Left' }, { value: 'center', label: <AlignCenter size={13} />, title: 'Center' }, { value: 'right', label: <AlignRight size={13} />, title: 'Right' }, { value: 'justify', label: <AlignJustify size={13} />, title: 'Justify' }]} />)}
          {field('textDecoration', 'Style', (
            <div className="flex gap-1">
              <Segmented size="sm" className="flex-1" value={get('textDecoration') || inh('textDecoration') || 'none'} onChange={(v) => set('textDecoration', v)} options={[{ value: 'none', label: <Minus size={13} />, title: 'None' }, { value: 'underline', label: <Underline size={13} />, title: 'Underline' }, { value: 'line-through', label: <Strikethrough size={13} />, title: 'Strikethrough' }]} />
              <button className={cn('grid h-7 w-7 place-items-center rounded-md border border-white/[0.06]', (get('fontStyle') || inh('fontStyle')) === 'italic' ? 'bg-ink-600 text-white' : 'text-ink-300')} onClick={() => set('fontStyle', (get('fontStyle') || inh('fontStyle')) === 'italic' ? 'normal' : 'italic')} title="Italic"><Italic size={13} /></button>
            </div>
          ))}
          {field('textTransform', 'Case', <Segmented size="sm" value={get('textTransform') || inh('textTransform') || 'none'} onChange={(v) => set('textTransform', v)} options={[{ value: 'none', label: '—' }, { value: 'uppercase', label: 'AA' }, { value: 'lowercase', label: 'aa' }, { value: 'capitalize', label: 'Aa' }]} />)}
        </Group>
      )}

      <Group title="Background" defaultOpen={['section', 'container', 'card', 'button', 'column'].includes(type)}>
        {field('backgroundColor', 'Color', <ColorInput value={get('backgroundColor')} placeholder={inh('backgroundColor')} onChange={(v) => set('backgroundColor', v)} />)}
        {field('backgroundImage', 'Image', (
          <BackgroundImage value={get('backgroundImage') || ''} inherited={inh('backgroundImage')} onChange={(v, extra) => setMany({ backgroundImage: v, ...(extra || {}) }, 'bgimg')} />
        ))}
        {(get('backgroundImage') || inh('backgroundImage')) && (
          <>
            {field('backgroundSize', 'Size', <Segmented size="sm" value={get('backgroundSize') || inh('backgroundSize') || 'cover'} onChange={(v) => set('backgroundSize', v)} options={[{ value: 'cover', label: 'Cover' }, { value: 'contain', label: 'Contain' }, { value: 'auto', label: 'Auto' }]} />)}
            {field('backgroundPosition', 'Position', <Select value={get('backgroundPosition') || ''} placeholder={inh('backgroundPosition') || 'center'} onChange={(v) => set('backgroundPosition', v || null)} options={['center', 'top', 'bottom', 'left', 'right', 'top left', 'top right', 'bottom left', 'bottom right'].map((v) => ({ value: v, label: v }))} />)}
            {field('backgroundAttachment', 'Parallax', <Segmented size="sm" value={get('backgroundAttachment') || 'scroll'} onChange={(v) => set('backgroundAttachment', v)} options={[{ value: 'scroll', label: 'Off' }, { value: 'fixed', label: 'Fixed' }]} />)}
          </>
        )}
      </Group>

      <Group title="Border" defaultOpen={false}>
        <div className="grid grid-cols-2 gap-1.5">
          <MiniUnit label="Width" value={get('borderWidth')} placeholder={inh('borderWidth') || '0'} onChange={(v) => setMany({ borderWidth: v, borderStyle: v ? get('borderStyle') || 'solid' : null }, 'bw')} units={['px']} />
          <div className="flex items-center gap-1">
            <span className="w-9 shrink-0 text-[10.5px] text-ink-400">Style</span>
            <Select value={get('borderStyle') || ''} placeholder={inh('borderStyle') || 'none'} onChange={(v) => set('borderStyle', v || null)} options={['solid', 'dashed', 'dotted', 'none'].map((v) => ({ value: v, label: v }))} />
          </div>
        </div>
        {field('borderColor', 'Color', <ColorInput value={get('borderColor')} placeholder={inh('borderColor')} onChange={(v) => set('borderColor', v)} />)}
        {field('borderRadius', 'Radius', <RadiusPicker value={get('borderRadius')} placeholder={inh('borderRadius')} onChange={(v) => set('borderRadius', v)} />)}
      </Group>

      <Group title="Effects" defaultOpen={false}>
        {field('boxShadow', 'Shadow', <Select value={get('boxShadow') || ''} placeholder={inh('boxShadow') ? 'Inherited' : 'None'} onChange={(v) => set('boxShadow', v || null)} options={SHADOWS} />)}
        {field('opacity', 'Opacity', (
          <div className="flex items-center gap-2">
            <input type="range" min={0} max={1} step={0.05} value={Number(get('opacity') ?? inh('opacity') ?? 1)} onChange={(e) => set('opacity', e.target.value)} className="h-1 flex-1 accent-[#5b8cff]" />
            <span className="w-9 text-right text-[11.5px] tabular-nums text-ink-200">{Math.round(Number(get('opacity') ?? inh('opacity') ?? 1) * 100)}%</span>
          </div>
        ))}
        {field('transform', 'Transform', <Select value={get('transform') || ''} placeholder="None" onChange={(v) => set('transform', v || null)} options={[{ value: 'translateY(-4px)', label: 'Lift' }, { value: 'scale(1.03)', label: 'Grow' }, { value: 'scale(0.97)', label: 'Shrink' }, { value: 'rotate(-2deg)', label: 'Tilt' }, { value: 'none', label: 'None' }]} />, 'Great combined with the hover state')}
        {field('transition', 'Transition', <Select value={get('transition') || ''} placeholder="None" onChange={(v) => set('transition', v || null)} options={[{ value: 'all .2s ease', label: 'Fast' }, { value: 'all .35s ease', label: 'Smooth' }, { value: 'all .6s cubic-bezier(.2,.7,.2,1)', label: 'Slow' }]} />)}
        {field('filter', 'Filter', <Select value={get('filter') || ''} placeholder="None" onChange={(v) => set('filter', v || null)} options={[{ value: 'grayscale(1)', label: 'Grayscale' }, { value: 'blur(4px)', label: 'Blur' }, { value: 'brightness(0.8)', label: 'Darken' }, { value: 'saturate(1.4)', label: 'Vivid' }, { value: 'sepia(0.6)', label: 'Sepia' }]} />)}
        {field('cursor', 'Cursor', <Select value={get('cursor') || ''} placeholder="Auto" onChange={(v) => set('cursor', v || null)} options={['pointer', 'default', 'text', 'grab'].map((v) => ({ value: v, label: v }))} />)}
      </Group>

      <Group title="Position" defaultOpen={false}>
        {field('position', 'Type', <Select value={get('position') || ''} placeholder={inh('position') || 'static'} onChange={(v) => set('position', v || null)} options={['static', 'relative', 'absolute', 'sticky', 'fixed'].map((v) => ({ value: v, label: v }))} />)}
        {(get('position') || inh('position')) && (get('position') || inh('position')) !== 'static' && (
          <div className="grid grid-cols-2 gap-1.5">
            <MiniUnit label="Top" value={get('top')} placeholder={inh('top') || 'auto'} onChange={(v) => set('top', v)} />
            <MiniUnit label="Right" value={get('right')} placeholder={inh('right') || 'auto'} onChange={(v) => set('right', v)} />
            <MiniUnit label="Bottom" value={get('bottom')} placeholder={inh('bottom') || 'auto'} onChange={(v) => set('bottom', v)} />
            <MiniUnit label="Left" value={get('left')} placeholder={inh('left') || 'auto'} onChange={(v) => set('left', v)} />
          </div>
        )}
        {field('zIndex', 'Z-index', <UnitInput value={get('zIndex')} placeholder={inh('zIndex') || 'auto'} units={[]} onChange={(v) => set('zIndex', v)} />)}
      </Group>
      {def && <div className="px-3 py-3 text-[11px] text-ink-400">Tip: hold <b>Shift</b> while pressing ↑/↓ in number fields to step by 10.</div>}
    </div>
  );
}

const SHADOWS = [
  { value: 'none', label: 'None' },
  { value: '0 1px 2px rgba(15,23,42,0.08)', label: 'Subtle' },
  { value: '0 8px 24px -8px rgba(15,23,42,0.18)', label: 'Small' },
  { value: '0 20px 40px -16px rgba(15,23,42,0.28)', label: 'Medium' },
  { value: '0 40px 80px -30px rgba(15,23,42,0.45)', label: 'Large' },
  { value: '0 0 0 1px var(--c-border), 0 12px 32px -12px rgba(15,23,42,0.2)', label: 'Card' },
  { value: '0 20px 50px -18px color-mix(in srgb, var(--c-primary) 60%, transparent)', label: 'Glow' },
];

function MiniUnit({ label, value, placeholder, onChange, units }: { label: string; value: string | undefined; placeholder?: string; onChange: (v: string | null) => void; units?: string[] }) {
  return (
    <div className="flex items-center gap-1">
      <span className={cn('w-9 shrink-0 text-[10.5px]', value !== undefined ? 'text-brand-300' : 'text-ink-400')}>{label}</span>
      <UnitInput value={value} placeholder={placeholder} onChange={onChange} units={units} />
    </div>
  );
}

function BoxEditor({ label, prefix, get, inh, set }: { label: string; prefix: 'margin' | 'padding'; get: (p: string) => string | undefined; inh: (p: string) => string | undefined; set: (p: string, v: string | null) => void }) {
  const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
  const val = (s: string) => get(`${prefix}${s}`);
  const ph = (s: string) => inh(`${prefix}${s}`) || (get(prefix) || inh(prefix) || '0').split(/\s+/)[0];
  return (
    <div className="rounded-lg border border-white/[0.06] bg-ink-850 p-2">
      <div className="mb-1.5 flex items-center justify-between text-[10.5px] uppercase tracking-wider text-ink-400">
        <span>{label}</span>
        {sides.some((s) => val(s) !== undefined) && <button className="normal-case tracking-normal text-ink-400 hover:text-white" onClick={() => sides.forEach((s) => set(`${prefix}${s}`, null))}>Reset</button>}
      </div>
      <div className="grid grid-cols-[1fr_1fr] gap-1.5">
        {sides.map((s) => (
          <div key={s} className="flex items-center gap-1">
            <span className={cn('w-4 shrink-0 text-center text-[10.5px]', val(s) !== undefined ? 'text-brand-300' : 'text-ink-500')}>{s[0]}</span>
            <UnitInput value={val(s)} placeholder={ph(s)} onChange={(v) => set(`${prefix}${s}`, v)} units={['px', '%', 'em', 'rem']} />
          </div>
        ))}
      </div>
    </div>
  );
}

function GridColumns({ value, onChange }: { value: string | undefined; onChange: (v: string) => void }) {
  const m = /repeat\((\d+)/.exec(value || '');
  const count = m ? Number(m[1]) : (value || '').split(/\s+/).filter((x) => x && x !== '').length || 1;
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <button key={n} onClick={() => onChange(n === 1 ? 'minmax(0, 1fr)' : `repeat(${n}, minmax(0, 1fr))`)} className={cn('h-7 flex-1 rounded-md border text-[11.5px]', count === n ? 'border-brand-500 bg-brand-500/20 text-white' : 'border-white/[0.07] text-ink-300 hover:text-white')}>{n}</button>
      ))}
    </div>
  );
}

function RadiusPicker({ value, placeholder, onChange }: { value: string | undefined; placeholder?: string; onChange: (v: string | null) => void }) {
  return (
    <div className="flex gap-1">
      <div className="flex-1"><UnitInput value={value} placeholder={placeholder || '0'} onChange={onChange} units={['px', '%']} /></div>
      {[['0', 'None'], ['var(--radius)', 'Theme'], ['var(--radius-lg)', 'Large'], ['999px', 'Pill']].map(([v, l]) => (
        <button key={v} title={l} onClick={() => onChange(v)} className={cn('grid h-8 w-7 place-items-center rounded-md border text-[10px]', value === v ? 'border-brand-500 text-white' : 'border-white/[0.07] text-ink-400 hover:text-white')}>
          <span className="h-3 w-3 border-l-2 border-t-2 border-current" style={{ borderTopLeftRadius: v === '0' ? 0 : v === '999px' ? 8 : v === 'var(--radius)' ? 3 : 5 }} />
        </button>
      ))}
    </div>
  );
}

function FocalPoint({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [x, y] = value.split(/\s+/).map((v) => parseFloat(v));
  const pts = [0, 50, 100];
  return (
    <div className="grid w-[72px] grid-cols-3 gap-0.5 rounded-md border border-white/[0.07] p-1">
      {pts.flatMap((py) => pts.map((px) => (
        <button key={`${px}-${py}`} onClick={() => onChange(`${px}% ${py}%`)} className={cn('h-4 rounded-sm', Math.abs((x || 50) - px) < 1 && Math.abs((y || 50) - py) < 1 ? 'bg-brand-500' : 'bg-white/[0.08] hover:bg-white/20')} title={`${px}% ${py}%`} />
      )))}
    </div>
  );
}

function BackgroundImage({ value, inherited, onChange }: { value: string; inherited?: string; onChange: (v: string | null, extra?: Record<string, string | null>) => void }) {
  const current = value || inherited || '';
  const m = /url\((['"]?)([^'")]+)\1\)/.exec(current);
  const src = m ? m[2] : '';
  const isGradient = /gradient/.test(current) && !m;
  return (
    <div className="space-y-1.5">
      <ImageInput value={src} onChange={(v) => (v ? onChange(`url("${v}")`, { backgroundSize: 'cover', backgroundPosition: 'center' }) : onChange(null))} />
      <div className="flex gap-1">
        <select className="field h-7 text-[11px]" value={isGradient ? current : ''} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">Gradient…</option>
          <option value="linear-gradient(135deg, var(--c-primary), var(--c-accent))">Primary → Accent</option>
          <option value="linear-gradient(180deg, var(--c-surface), var(--c-bg))">Surface fade</option>
          <option value="radial-gradient(60% 50% at 50% 0%, color-mix(in srgb, var(--c-primary) 30%, transparent), transparent 70%)">Top glow</option>
          <option value="linear-gradient(135deg, #0f172a, #1e3a8a)">Midnight</option>
          <option value="linear-gradient(135deg, #ff9a8b, #ff6a88 55%, #ff99ac)">Sunset</option>
        </select>
      </div>
    </div>
  );
}
