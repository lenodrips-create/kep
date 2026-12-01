import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { X } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from './controls';

export function Modal({ open, onClose, title, children, footer, width = 520, className, bodyClassName }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; width?: number | string; className?: string; bodyClassName?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[500] flex animate-fade-in items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={cn('flex max-h-[min(92vh,900px)] w-full animate-pop flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-ink-750 shadow-2xl shadow-black/60', className)} style={{ maxWidth: width }}>
        {title !== undefined && (
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/[0.06] pl-5 pr-2.5">
            <div className="text-[14px] font-semibold text-ink-50">{title}</div>
            <button onClick={onClose} className="rounded-md p-1.5 text-ink-300 hover:bg-white/[0.06] hover:text-white" aria-label="Close">
              <X size={16} />
            </button>
          </div>
        )}
        <div className={cn('min-h-0 flex-1 overflow-y-auto', bodyClassName ?? 'p-5')}>{children}</div>
        {footer && <div className="flex shrink-0 items-center justify-end gap-2 border-t border-white/[0.06] bg-ink-800/60 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

function mountDialog<T>(render: (resolve: (v: T) => void) => ReactNode): Promise<T> {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = (v: T) => {
      resolve(v);
      setTimeout(() => {
        root.unmount();
        host.remove();
      });
    };
    root.render(<>{render(done)}</>);
  });
}

export function confirmDialog(opts: { title: string; message: ReactNode; confirmLabel?: string; danger?: boolean }): Promise<boolean> {
  return mountDialog<boolean>((resolve) => <ConfirmView {...opts} resolve={resolve} />);
}

function ConfirmView({ title, message, confirmLabel = 'Confirm', danger, resolve }: { title: string; message: ReactNode; confirmLabel?: string; danger?: boolean; resolve: (v: boolean) => void }) {
  const [open, setOpen] = useState(true);
  const close = (v: boolean) => {
    setOpen(false);
    resolve(v);
  };
  return (
    <Modal open={open} onClose={() => close(false)} title={title} width={420} footer={<><Button variant="ghost" onClick={() => close(false)}>Cancel</Button><Button variant={danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>{confirmLabel}</Button></>}>
      <div className="text-[13px] leading-relaxed text-ink-200">{message}</div>
    </Modal>
  );
}

export function promptDialog(opts: { title: string; label?: string; initial?: string; placeholder?: string; confirmLabel?: string }): Promise<string | null> {
  return mountDialog<string | null>((resolve) => <PromptView {...opts} resolve={resolve} />);
}

function PromptView({ title, label, initial = '', placeholder, confirmLabel = 'Save', resolve }: { title: string; label?: string; initial?: string; placeholder?: string; confirmLabel?: string; resolve: (v: string | null) => void }) {
  const [open, setOpen] = useState(true);
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.select();
  }, []);
  const close = (v: string | null) => {
    setOpen(false);
    resolve(v);
  };
  return (
    <Modal open={open} onClose={() => close(null)} title={title} width={420} footer={<><Button variant="ghost" onClick={() => close(null)}>Cancel</Button><Button variant="primary" disabled={!value.trim()} onClick={() => close(value.trim())}>{confirmLabel}</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); if (value.trim()) close(value.trim()); }}>
        {label && <label className="mb-1.5 block text-[12px] text-ink-300">{label}</label>}
        <input ref={ref} autoFocus className="field h-9" value={value} placeholder={placeholder} onChange={(e) => setValue(e.target.value)} />
      </form>
    </Modal>
  );
}
