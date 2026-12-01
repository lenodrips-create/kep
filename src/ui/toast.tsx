import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '../lib/utils';

export type ToastTone = 'info' | 'success' | 'error';
interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  action?: { label: string; onClick: () => void };
}

let seq = 0;
const listeners = new Set<(t: ToastItem[]) => void>();
let items: ToastItem[] = [];

function emit() {
  for (const l of listeners) l(items);
}

export function toast(message: string, tone: ToastTone = 'info', opts: { duration?: number; action?: ToastItem['action'] } = {}): void {
  const item: ToastItem = { id: ++seq, message, tone, action: opts.action };
  items = [...items.slice(-3), item];
  emit();
  setTimeout(() => dismiss(item.id), opts.duration ?? (tone === 'error' ? 6000 : 3200));
}

function dismiss(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

export function ToastHost() {
  const [list, setList] = useState<ToastItem[]>(items);
  useEffect(() => {
    listeners.add(setList);
    return () => {
      listeners.delete(setList);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[1000] flex -translate-x-1/2 flex-col items-center gap-2" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="pointer-events-auto flex max-w-[520px] animate-slide-up items-center gap-2.5 rounded-lg border border-white/10 bg-ink-650/95 px-3.5 py-2.5 text-[12.5px] text-ink-50 shadow-2xl shadow-black/50 backdrop-blur">
          {t.tone === 'success' ? <CheckCircle2 size={15} className="shrink-0 text-ok" /> : t.tone === 'error' ? <AlertTriangle size={15} className="shrink-0 text-danger" /> : <Info size={15} className="shrink-0 text-brand-400" />}
          <span className="leading-snug">{t.message}</span>
          {t.action && (
            <button className="ml-1 rounded px-1.5 py-0.5 font-semibold text-brand-300 hover:bg-white/10" onClick={() => { t.action!.onClick(); dismiss(t.id); }}>
              {t.action.label}
            </button>
          )}
          <button className={cn('ml-1 rounded p-0.5 text-ink-300 hover:text-white')} onClick={() => dismiss(t.id)} aria-label="Dismiss">
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
