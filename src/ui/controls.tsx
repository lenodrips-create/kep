import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; icon?: ReactNode; loading?: boolean }>(function Button(
  { variant = 'secondary', size = 'md', icon, loading, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-[background-color,border-color,color,box-shadow,opacity] disabled:opacity-50',
        size === 'sm' && 'h-7 px-2.5 text-[12px]',
        size === 'md' && 'h-8 px-3 text-[12.5px]',
        size === 'lg' && 'h-10 px-4 text-[13.5px]',
        variant === 'primary' && 'bg-brand-500 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.18),0_1px_2px_rgba(0,0,0,.4)] hover:bg-brand-400',
        variant === 'secondary' && 'border border-white/[0.08] bg-ink-700 text-ink-50 hover:border-white/[0.14] hover:bg-ink-650',
        variant === 'outline' && 'border border-white/[0.12] bg-transparent text-ink-100 hover:bg-white/[0.04]',
        variant === 'ghost' && 'text-ink-200 hover:bg-white/[0.06] hover:text-ink-50',
        variant === 'danger' && 'bg-danger/90 text-white hover:bg-danger',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner size={14} /> : icon}
      {children}
    </button>
  );
});

export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; label: string; size?: 'sm' | 'md' }>(function IconButton({ active, label, className, size = 'md', children, ...rest }, ref) {
  return (
    <button
      ref={ref}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-md text-ink-300 transition-colors hover:bg-white/[0.06] hover:text-ink-50 disabled:opacity-40 disabled:hover:bg-transparent',
        size === 'md' ? 'h-8 w-8' : 'h-6 w-6',
        active && 'bg-white/[0.08] text-ink-50',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={cn('animate-spin', className)} aria-label="Loading">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" fill="none" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Toggle({ checked, onChange, label, className }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; className?: string }) {
  return (
    <label className={cn('flex cursor-pointer select-none items-center justify-between gap-3 text-[12.5px] text-ink-200', className)}>
      {label && <span>{label}</span>}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn('relative h-[18px] w-8 shrink-0 rounded-full transition-colors', checked ? 'bg-brand-500' : 'bg-ink-600')}
      >
        <span className={cn('absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-[left]', checked ? 'left-[16px]' : 'left-[2px]')} />
      </button>
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className, size = 'md' }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; title?: string }[]; className?: string; size?: 'sm' | 'md' }) {
  return (
    <div className={cn('flex rounded-md border border-white/[0.06] bg-ink-850 p-0.5', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          aria-label={o.title}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex flex-1 items-center justify-center gap-1 rounded-[5px] font-medium transition-colors',
            size === 'sm' ? 'h-6 px-1.5 text-[11px]' : 'h-7 px-2 text-[12px]',
            value === o.value ? 'bg-ink-600 text-ink-50 shadow-sm' : 'text-ink-300 hover:text-ink-100',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Select({ value, onChange, options, className, placeholder }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; className?: string; placeholder?: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={cn('field appearance-none bg-[url("data:image/svg+xml;utf8,<svg xmlns=%27http://www.w3.org/2000/svg%27 width=%2710%27 height=%276%27><path d=%27M1 1l4 4 4-4%27 stroke=%27%238b8d9b%27 stroke-width=%271.5%27 fill=%27none%27/></svg>")] bg-[length:10px_6px] bg-[right_8px_center] bg-no-repeat pr-6', className)}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-white/10 bg-white/[0.04] px-1 py-px font-sans text-[10.5px] text-ink-300">{children}</kbd>;
}

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'brand' | 'ok' | 'warn' | 'danger'; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded px-1.5 py-px text-[10.5px] font-semibold uppercase tracking-wide',
        tone === 'neutral' && 'bg-white/[0.06] text-ink-300',
        tone === 'brand' && 'bg-brand-500/15 text-brand-300',
        tone === 'ok' && 'bg-ok/15 text-ok',
        tone === 'warn' && 'bg-warn/15 text-warn',
        tone === 'danger' && 'bg-danger/15 text-danger',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      {icon && <div className="mb-1 text-ink-400">{icon}</div>}
      <div className="text-[13px] font-medium text-ink-100">{title}</div>
      {children && <div className="max-w-xs text-[12px] leading-relaxed text-ink-300">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
