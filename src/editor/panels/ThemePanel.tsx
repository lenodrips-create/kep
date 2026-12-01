import { Check, Code2 } from 'lucide-react';
import type { Theme } from '@shared/types';
import { FONTS, THEME_PRESETS, THEME_COLOR_VARS } from '@shared/theme';
import { updateTheme } from '@shared/ops';
import { deepClone } from '@shared/util';
import { useEditor } from '../store';
import { ColorInput, ImageInput, Row, TextInput } from '../inspector/fields';
import { cn } from '../../lib/utils';
import { Button, Segmented, Select } from '../../ui/controls';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-white/[0.06] px-3 py-3.5">
      <div className="panel-title mb-2.5">{title}</div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

export default function ThemePanel() {
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const theme = project.theme;
  const setTheme = (changes: Parameters<typeof updateTheme>[1], key: string) => update('Theme', (d) => { updateTheme(d, changes); }, { coalesce: `theme-${key}` });
  const setSettings = (key: keyof typeof project.settings, value: string) => update('Site settings', (d) => { (d.settings as any)[key] = value; }, { coalesce: `settings-${key}` });
  const fontOptions = FONTS.map((f) => ({ value: f.family, label: `${f.family}${f.category === 'serif' ? ' · serif' : f.category === 'display' ? ' · display' : f.category === 'mono' ? ' · mono' : ''}` }));
  return (
    <div className="h-full overflow-y-auto pb-6">
      <Section title="Theme presets">
        <div className="grid grid-cols-2 gap-2">
          {THEME_PRESETS.map((p) => {
            const active = p.theme.colors.primary === theme.colors.primary && p.theme.fonts.heading === theme.fonts.heading && p.theme.colors.background === theme.colors.background;
            return (
              <button key={p.id} onClick={() => update(`Apply theme ${p.name}`, (d) => { d.theme = deepClone(p.theme); })} className={cn('relative overflow-hidden rounded-lg border text-left transition', active ? 'border-brand-500' : 'border-white/[0.07] hover:border-white/20')} data-testid={`theme-${p.id}`}>
                <div className="flex h-12 items-end gap-1 p-2" style={{ background: p.theme.colors.background }}>
                  <span className="text-[17px] leading-none" style={{ fontFamily: `"${p.theme.fonts.heading}", serif`, color: p.theme.colors.heading, fontWeight: p.theme.headingWeight }}>Aa</span>
                  <span className="ml-auto h-3.5 w-3.5 rounded-full" style={{ background: p.theme.colors.primary }} />
                  <span className="h-3.5 w-3.5 rounded-full" style={{ background: p.theme.colors.accent }} />
                  <span className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ background: p.theme.colors.surface }} />
                </div>
                <div className="bg-ink-800 px-2 py-1.5 text-[11px] font-medium text-ink-200">{p.name}</div>
                {active && <Check size={12} className="absolute right-1.5 top-1.5 rounded-full bg-brand-500 p-0.5 text-white" />}
              </button>
            );
          })}
        </div>
      </Section>
      <Section title="Colors">
        {THEME_COLOR_VARS.map((c) => (
          <Row key={c.key} label={c.label}>
            <ColorInput value={theme.colors[c.key]} onChange={(v) => v && /^(#|rgb|hsl)/.test(v) && setTheme({ colors: { [c.key]: v } }, `color-${c.key}`)} />
          </Row>
        ))}
      </Section>
      <Section title="Typography">
        <Row label="Headings"><Select value={theme.fonts.heading} onChange={(v) => setTheme({ fonts: { heading: v } }, 'font-h')} options={fontOptions} /></Row>
        <Row label="Body"><Select value={theme.fonts.body} onChange={(v) => setTheme({ fonts: { body: v } }, 'font-b')} options={fontOptions} /></Row>
        <Row label="Base size"><RangeInput value={theme.baseFontSize} min={14} max={20} unit="px" onChange={(v) => setTheme({ baseFontSize: v }, 'base')} /></Row>
        <Row label="Weight"><Select value={String(theme.headingWeight)} onChange={(v) => setTheme({ headingWeight: Number(v) }, 'hw')} options={[300, 400, 500, 600, 700, 800].map((w) => ({ value: String(w), label: String(w) }))} /></Row>
        <Row label="Case"><Segmented size="sm" value={theme.headingTransform} onChange={(v) => setTheme({ headingTransform: v as Theme['headingTransform'] }, 'ht')} options={[{ value: 'none', label: 'Aa' }, { value: 'uppercase', label: 'AA' }]} /></Row>
        <Row label="Tracking"><Select value={theme.headingLetterSpacing} onChange={(v) => setTheme({ headingLetterSpacing: v }, 'hls')} options={['-0.04em', '-0.03em', '-0.02em', '-0.01em', '0', '0.01em', '0.02em', '0.05em'].map((v) => ({ value: v, label: v }))} /></Row>
      </Section>
      <Section title="Shape & layout">
        <Row label="Radius"><RangeInput value={theme.radius} min={0} max={32} unit="px" onChange={(v) => setTheme({ radius: v }, 'radius')} /></Row>
        <Row label="Buttons"><Segmented size="sm" value={theme.buttonShape} onChange={(v) => setTheme({ buttonShape: v as Theme['buttonShape'] }, 'btn')} options={[{ value: 'square', label: 'Square' }, { value: 'rounded', label: 'Rounded' }, { value: 'pill', label: 'Pill' }]} /></Row>
        <Row label="Max width"><RangeInput value={theme.maxWidth} min={960} max={1600} step={20} unit="px" onChange={(v) => setTheme({ maxWidth: v }, 'maxw')} /></Row>
      </Section>
      <Section title="Site settings">
        <Row label="Site name"><TextInput value={project.settings.siteName} onChange={(v) => setSettings('siteName', v)} /></Row>
        <Row label="Language"><TextInput value={project.settings.language} placeholder="en" onChange={(v) => setSettings('language', v)} /></Row>
        <Row label="Email" hint="Used by forms (without endpoint) and cart checkout fallback"><TextInput value={project.settings.contactEmail || ''} placeholder="hello@yoursite.com" onChange={(v) => setSettings('contactEmail', v)} /></Row>
        <Row label="Form URL" hint="Endpoint that receives form submissions, e.g. https://formspree.io/f/xyz"><TextInput value={project.settings.formEndpoint || ''} placeholder="https://formspree.io/f/…" onChange={(v) => setSettings('formEndpoint', v)} /></Row>
        <Row label="Checkout" hint="Where the cart's Checkout button goes (Stripe Payment Link, Shopify checkout…)"><TextInput value={project.settings.checkoutUrl || ''} placeholder="https://buy.stripe.com/…" onChange={(v) => setSettings('checkoutUrl', v)} /></Row>
        <Row label="Currency"><Select value={project.settings.currency} onChange={(v) => setSettings('currency', v)} options={['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'DKK', 'SEK', 'CHF', 'INR', 'BRL', 'MXN'].map((c) => ({ value: c, label: c }))} /></Row>
        <div>
          <div className="mb-1 text-[11.5px] text-ink-300">Favicon</div>
          <ImageInput value={project.settings.favicon || ''} onChange={(v) => setSettings('favicon', v)} />
        </div>
        <div>
          <div className="mb-1 text-[11.5px] text-ink-300">Site description</div>
          <TextInput multiline rows={2} value={project.description || ''} onChange={(v) => update('Description', (d) => { d.description = v; }, { coalesce: 'desc' })} />
        </div>
        <Button size="sm" variant="secondary" className="w-full" icon={<Code2 size={13} />} onClick={() => useEditor.getState().set({ codeOpen: true })}>Custom code (CSS, JS, head)</Button>
      </Section>
    </div>
  );
}

function RangeInput({ value, min, max, step = 1, unit, onChange }: { value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-2">
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-1 flex-1 cursor-pointer accent-[#5b8cff]" />
      <span className="w-12 text-right text-[11.5px] tabular-nums text-ink-200">{value}{unit}</span>
    </div>
  );
}
