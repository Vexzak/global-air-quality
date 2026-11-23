import React, { useEffect, useMemo, useState } from 'react';
import { AQI_CATEGORIES } from '../config/datasetConfig.js';
import { AQI_MEANINGS, AQI_SOURCE, BY_ID, COLUMN_GUIDE, GLOSSARY, GROUPS } from '../lib/glossary.js';
import { useRoute } from '../lib/route.js';
import { useFilters } from '../state/FilterContext.jsx';
import { SourceLink } from '../components/ui/InfoBodies.jsx';
import { Panel } from '../components/ui/ChartCard.jsx';
import { TextInput } from '../components/ui/Controls.jsx';
import { EmptyBlock } from '../components/ui/StateView.jsx';

function Chip({ label, value, mono = false }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-surface2 px-2 py-0.5 text-xs text-fg2">
      <span className="font-semibold text-fg">{label}</span>
      <span className={mono ? 'font-mono' : ''}>{value}</span>
    </span>
  );
}

function TermCard({ entry, highlighted }) {
  return (
    <article
      id={`term-${entry.id}`}
      tabIndex={-1}
      aria-labelledby={`term-title-${entry.id}`}
      className={`scroll-mt-4 rounded-xl border bg-surface p-4 shadow-card ${highlighted ? 'border-[rgb(var(--ring))] ring-2 ring-[rgb(var(--ring))]/40' : 'border-line'}`}
    >
      <h3 id={`term-title-${entry.id}`} className="text-base font-semibold text-fg">
        {entry.term}
      </h3>
      {(entry.unit || entry.columns) && (
        <p className="mt-1.5 flex flex-wrap gap-1.5">
          {entry.unit && <Chip label="Unit" value={entry.unit} />}
          {entry.columns && <Chip label="CSV column" value={entry.columns.join(', ')} mono />}
        </p>
      )}
      <p className="mt-2 text-sm leading-relaxed text-fg">{entry.plain}</p>
      {entry.detail && <p className="mt-2 text-sm leading-relaxed text-fg2">{entry.detail}</p>}
      {entry.sources && (
        <ul className="mt-3 space-y-1 border-t border-line pt-2.5 text-xs">
          {entry.sources.map((s) => (
            <li key={s.url}>
              <span className="text-fg2">Source: </span>
              <SourceLink href={s.url}>{s.citation}</SourceLink>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export default function GlossaryPage() {
  const { query } = useRoute();
  const { query: filterQuery } = useFilters();
  const wanted = new URLSearchParams(query).get('term');
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();

  // A term opened from a link must not be hidden by an old search.
  useEffect(() => {
    if (wanted) setSearch('');
  }, [wanted]);

  // Jump to a term opened from a ⓘ button. Delayed so it runs after the app
  // scrolls to the top on a tab change.
  useEffect(() => {
    if (!wanted) return undefined;
    const timer = setTimeout(() => {
      const el = document.getElementById(`term-${wanted}`);
      if (el) {
        el.scrollIntoView({ block: 'start', behavior: 'auto' });
        el.focus({ preventScroll: true });
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [wanted]);

  const matches = (g) =>
    !q ||
    [g.term, g.short, g.plain, g.detail, ...(g.columns || [])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);

  const groups = useMemo(
    () => GROUPS.map((group) => ({ ...group, items: GLOSSARY.filter((g) => g.group === group.id && matches(g)) })).filter((g) => g.items.length > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q],
  );
  const columns = COLUMN_GUIDE.filter((c) => !q || `${c.column} ${c.name}`.toLowerCase().includes(q));
  const linkTo = (id) => `#/glossary?${filterQuery ? `${filterQuery}&` : ''}term=${encodeURIComponent(id)}`;

  return (
    <div className="space-y-5">
      <Panel className="p-4 sm:p-5">
        <h2 className="text-base font-semibold text-fg">Definition of terms</h2>
        <p className="mt-1 max-w-3xl text-sm text-fg2">
          Plain-language meanings of the columns, pollutants, units and statistics used in this dashboard. Look for the small ⓘ buttons next to terms elsewhere in the app: they open the same definitions.
        </p>
        <div className="mt-3 max-w-md">
          <TextInput label="Search terms, columns or units" type="search" value={search} onChange={setSearch} placeholder="e.g. no2, ppb, median" />
        </div>
      </Panel>

      {columns.length > 0 && (
        <Panel className="p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-fg">Your CSV columns in plain words</h2>
          <p className="mb-3 mt-0.5 text-xs text-fg2">The column names in the file look technical. This table says what each one is.</p>
          <div className="overflow-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="CSV columns explained, scrollable">
            <table className="w-full min-w-max text-left text-sm">
              <caption className="sr-only">What each CSV column means</caption>
              <thead className="bg-surface2 text-xs text-fg2">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">CSV column</th>
                  <th scope="col" className="px-3 py-2 font-medium">In plain words</th>
                  <th scope="col" className="px-3 py-2 font-medium">Unit</th>
                  <th scope="col" className="px-3 py-2 font-medium">Definition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {columns.map((c) => (
                  <tr key={c.column}>
                    <th scope="row" className="whitespace-nowrap px-3 py-1.5 text-left font-mono text-xs font-normal text-fg">{c.column}</th>
                    <td className="px-3 py-1.5 text-fg">{c.name}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-fg2">{BY_ID[c.id]?.unit || '—'}</td>
                    <td className="px-3 py-1.5">
                      <a href={linkTo(c.id)} className="font-medium text-link underline underline-offset-2 hover:text-fg">
                        {BY_ID[c.id]?.short || BY_ID[c.id]?.term}
                        <span className="sr-only"> definition</span>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-fg2">
            A column called <span className="font-mono">city_population_millions</span> is not part of the system, so it is removed when you upload.
          </p>
        </Panel>
      )}

      {!q && (
        <Panel className="p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-fg">The AQI scale</h2>
          <p className="mb-3 mt-0.5 text-xs text-fg2">What each colour band means for health.</p>
          <div className="overflow-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="AQI scale, scrollable">
            <table className="w-full min-w-max text-left text-sm">
              <caption className="sr-only">AQI categories, ranges and health meaning</caption>
              <thead className="bg-surface2 text-xs text-fg2">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Category</th>
                  <th scope="col" className="px-3 py-2 font-medium">AQI</th>
                  <th scope="col" className="px-3 py-2 font-medium">What it means</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {AQI_CATEGORIES.map((c) => (
                  <tr key={c.key}>
                    <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-medium text-fg">
                      <span className="inline-flex items-center gap-2">
                        <span aria-hidden="true" className="h-3 w-3 rounded-sm border border-black/25" style={{ backgroundColor: c.color }} />
                        {c.label}
                      </span>
                    </th>
                    <td className="tabular whitespace-nowrap px-3 py-2 text-fg">
                      {c.min}–{c.max}
                    </td>
                    <td className="min-w-[280px] px-3 py-2 text-fg2">{AQI_MEANINGS[c.key]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs">
            <span className="text-fg2">Source: </span>
            <SourceLink href={AQI_SOURCE.url}>{AQI_SOURCE.citation}</SourceLink>
          </p>
        </Panel>
      )}

      {groups.length === 0 && columns.length === 0 ? (
        <Panel>
          <EmptyBlock title={`No terms match "${search}"`} message="Try a shorter word, or a column name such as no2_ppb." height={200} />
        </Panel>
      ) : (
        groups.map((group) => (
          <section key={group.id} aria-labelledby={`group-${group.id}`}>
            <h2 id={`group-${group.id}`} className="mb-2 text-sm font-semibold uppercase tracking-wide text-fg2">
              {group.label}
            </h2>
            <div className="grid gap-3 lg:grid-cols-2">
              {group.items.map((entry) => (
                <TermCard key={entry.id} entry={entry} highlighted={wanted === entry.id} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
