import React, { useEffect, useState } from 'react';
import { TABS, setRoute, useRoute } from '../../lib/route.js';
import { fmt, fmtDate } from '../../lib/format.js';
import { useDataset } from '../../state/DatasetContext.jsx';
import { useFilters } from '../../state/FilterContext.jsx';
import Button from '../ui/Button.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { IconAnalytics, IconBook, IconCharts, IconClose, IconMap, IconMenu, IconOverview, IconTable, IconUpload, IconWind } from '../ui/Icons.jsx';

const ICONS = {
  overview: <IconOverview />,
  analytics: <IconAnalytics />,
  charts: <IconCharts />,
  map: <IconMap />,
  table: <IconTable />,
  upload: <IconUpload />,
  glossary: <IconBook />,
};

function Nav({ onNavigate }) {
  const { tab } = useRoute();
  const { query } = useFilters();
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5 px-3">
      {TABS.map((t) => {
        const active = t.id === tab;
        // Keep the active filters when moving between views (not for Upload).
        const href = `#/${t.id}${t.id !== 'upload' && query ? `?${query}` : ''}`;
        return (
          <a
            key={t.id}
            href={href}
            aria-current={active ? 'page' : undefined}
            onClick={onNavigate}
            className={`flex min-h-[40px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
              active ? 'font-semibold text-fg' : 'text-fg2 hover:bg-surface2 hover:text-fg'
            }`}
            style={active ? { backgroundColor: 'rgb(var(--accent) / 0.12)' } : undefined}
          >
            {ICONS[t.id]}
            {t.label}
          </a>
        );
      })}
    </nav>
  );
}

function SidebarContent({ onNavigate }) {
  const { dataset } = useDataset();
  const summary = dataset?.summary;
  const lastUpload = dataset?.uploads?.[0];
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-on-accent">
          <IconWind size={20} />
        </span>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-fg">Air Quality</p>
          <p className="text-xs text-fg2">Global analytics</p>
        </div>
      </div>
      <Nav onNavigate={onNavigate} />
      <div className="mt-auto space-y-3 border-t border-line px-5 py-4 text-xs text-fg2">
        {summary && (
          <div>
            <p className="font-medium text-fg">Stored dataset</p>
            <p className="tabular mt-1">{fmt(summary.recordCount)} records</p>
            <p>
              {fmtDate(summary.startDate)} – {fmtDate(summary.endDate)}
            </p>
            {lastUpload && <p className="mt-1">Last upload: {lastUpload.filename}</p>}
          </div>
        )}
        <ThemeToggle />
      </div>
    </div>
  );
}

export default function AppShell({ children }) {
  const { tab } = useRoute();
  const current = TABS.find((t) => t.id === tab) || TABS[0];
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  useEffect(() => {
    document.title = `${current.label} · Global Air Quality Analytics`;
  }, [current.label]);

  return (
    <div className="min-h-screen bg-page text-fg">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }} className="sr-only z-[2000] rounded-md bg-accent px-3 py-2 text-on-accent focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to main content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line bg-surface lg:block" aria-label="Sidebar">
        <SidebarContent />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/55" aria-hidden="true" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 border-r border-line bg-surface shadow-pop" aria-label="Sidebar">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close navigation" className="absolute right-2 top-3 rounded-md p-2 text-fg2 hover:bg-surface2">
              <IconClose />
            </button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-4 py-3.5 sm:px-6">
            <button type="button" onClick={() => setOpen(true)} aria-label="Open navigation" className="rounded-md p-2 text-fg2 hover:bg-surface2 lg:hidden">
              <IconMenu />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg font-semibold tracking-tight text-fg sm:text-xl">{current.label}</h1>
              <p className="truncate text-sm text-fg2">{current.description}</p>
            </div>
            <div className="hidden sm:block lg:hidden">
              <ThemeToggle />
            </div>
            {tab !== 'upload' && (
              <Button variant="primary" icon={<IconUpload size={16} />} onClick={() => setRoute({ tab: 'upload', query: '' })}>
                <span className="hidden sm:inline">Add data</span>
                <span className="sr-only sm:hidden">Add data</span>
              </Button>
            )}
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto max-w-[1500px] px-4 pb-12 pt-4 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
