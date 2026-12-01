import { NavLink, Outlet } from 'react-router-dom';
import { LayoutGrid, LayoutTemplate, Bot, BookOpen } from 'lucide-react';
import { cn } from '../lib/utils';

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="url(#kg)" />
      <path d="M10.5 8.5v15M10.5 16.5l8.5-8M13.8 13.6l6.2 9.9" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <defs>
        <linearGradient id="kg" x1="0" y1="0" x2="32" y2="32">
          <stop stopColor="#6d97ff" />
          <stop offset="1" stopColor="#3c62d6" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const nav = [
  { to: '/', label: 'Projects', icon: LayoutGrid, end: true },
  { to: '/templates', label: 'Templates', icon: LayoutTemplate },
  { to: '/integrations', label: 'Claude & API', icon: Bot },
];

export default function AppShell() {
  return (
    <div className="flex h-full">
      <aside className="flex w-[232px] shrink-0 flex-col border-r border-white/[0.06] bg-ink-850 px-3 py-4">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <Logo />
          <div>
            <div className="text-[14px] font-semibold tracking-tight text-white">Kep</div>
            <div className="text-[11px] text-ink-300">Website builder</div>
          </div>
        </div>
        <nav className="flex flex-col gap-0.5">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => cn('flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors', isActive ? 'bg-white/[0.07] text-white' : 'text-ink-300 hover:bg-white/[0.04] hover:text-ink-100')}
            >
              <n.icon size={16} strokeWidth={1.8} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto rounded-lg border border-white/[0.06] bg-gradient-to-b from-ink-750 to-ink-800 p-3">
          <div className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-ink-50">
            <BookOpen size={13} /> Tips
          </div>
          <p className="text-[11.5px] leading-relaxed text-ink-300">Double-click any text on the canvas to edit it. Press <span className="text-ink-100">/</span> in the editor to ask the AI assistant.</p>
        </div>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
