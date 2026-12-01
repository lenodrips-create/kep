import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../lib/utils';

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  shortcut?: string;
  divider?: boolean;
}

/** Dropdown menu anchored to its trigger, rendered in a portal. */
export function Menu({ trigger, items, align = 'end', className }: { trigger: (props: { onClick: (e: React.MouseEvent) => void; 'aria-expanded': boolean }) => ReactNode; items: MenuItem[]; align?: 'start' | 'end'; className?: string }) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  useLayoutEffect(() => {
    if (!anchor || !ref.current) return;
    const w = ref.current.offsetWidth;
    const hgt = ref.current.offsetHeight;
    let left = align === 'end' ? anchor.right - w : anchor.left;
    left = Math.max(8, Math.min(window.innerWidth - w - 8, left));
    let top = anchor.bottom + 4;
    if (top + hgt > window.innerHeight - 8) top = anchor.top - hgt - 4;
    setPos({ top, left });
  }, [anchor, align]);
  useEffect(() => {
    if (!anchor) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAnchor(null);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setAnchor(null);
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', key);
    window.addEventListener('blur', () => setAnchor(null));
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', key);
    };
  }, [anchor]);
  return (
    <>
      {trigger({
        onClick: (e) => {
          e.stopPropagation();
          setAnchor(anchor ? null : (e.currentTarget as HTMLElement).getBoundingClientRect());
        },
        'aria-expanded': !!anchor,
      })}
      {anchor &&
        createPortal(
          <div ref={ref} role="menu" className={cn('fixed z-[600] min-w-[180px] animate-pop rounded-lg border border-white/[0.08] bg-ink-700 p-1 shadow-2xl shadow-black/60', className)} style={pos}>
            {items.map((it, i) =>
              it.divider ? (
                <div key={i} className="my-1 h-px bg-white/[0.06]" />
              ) : (
                <button
                  key={i}
                  role="menuitem"
                  disabled={it.disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    setAnchor(null);
                    it.onClick?.();
                  }}
                  className={cn('flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[12.5px] transition-colors disabled:opacity-40', it.danger ? 'text-danger hover:bg-danger/10' : 'text-ink-100 hover:bg-white/[0.06]')}
                >
                  {it.icon && <span className="text-ink-300">{it.icon}</span>}
                  <span className="flex-1">{it.label}</span>
                  {it.shortcut && <span className="text-[11px] text-ink-400">{it.shortcut}</span>}
                </button>
              ),
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
