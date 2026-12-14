import React, { useState } from 'react';
import { AQI_CATEGORIES } from '../../config/datasetConfig.js';
import { useApi } from '../../hooks/useApi.js';
import { fmt, fmtDate } from '../../lib/format.js';
import { useDataset } from '../../state/DatasetContext.jsx';
import { useFilters } from '../../state/FilterContext.jsx';
import { Select, TextInput } from '../ui/Controls.jsx';
import Button from '../ui/Button.jsx';
import { IconChevronDown, IconClose } from '../ui/Icons.jsx';
import TermInfo from '../ui/TermInfo.jsx';

function addDays(iso, days) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function quickValue(filters, summary) {
  const { startDate, endDate } = filters;
  if (!startDate && !endDate) return 'all';
  const year = startDate.slice(0, 4);
  if (startDate === `${year}-01-01` && endDate === `${year}-12-31`) return year;
  if (summary && endDate === summary.endDate && startDate === addDays(summary.endDate, -364)) return 'last12';
  return 'custom';
}

function Chip({ children, onRemove, label }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-strong bg-surface2 py-0.5 pl-2.5 pr-1 text-xs text-fg">
      {children}
      <button type="button" onClick={onRemove} aria-label={`Remove filter ${label}`} className="rounded-full p-0.5 text-fg2 hover:bg-line hover:text-fg">
        <IconClose size={12} />
      </button>
    </span>
  );
}

/** Global filters: they apply to every tab and are kept in the URL. */
export default function FilterBar() {
  const { dataset } = useDataset();
  const { filters, setFilters, toggle, clear, activeCount } = useFilters();
  const [open, setOpen] = useState(false);
  const count = useApi('/count', { filters });
  if (!dataset) return null;

  const { options, summary } = dataset;
  const tree = options.tree || {};
  const countries = filters.continent ? Object.keys(tree[filters.continent] || {}) : options.countries;
  const cities = filters.country && filters.continent ? tree[filters.continent]?.[filters.country] || [] : filters.continent ? Object.values(tree[filters.continent] || {}).flat() : options.cities;
  const quick = quickValue(filters, summary);

  const onQuick = (value) => {
    if (value === 'all') setFilters({ startDate: '', endDate: '' });
    else if (value === 'last12') setFilters({ startDate: addDays(summary.endDate, -364), endDate: summary.endDate });
    else if (value !== 'custom') setFilters({ startDate: `${value}-01-01`, endDate: `${value}-12-31` });
  };

  const chips = [];
  if (filters.startDate || filters.endDate) {
    chips.push({ key: 'date', label: 'date range', text: `${filters.startDate ? fmtDate(filters.startDate) : 'Start'} – ${filters.endDate ? fmtDate(filters.endDate) : 'End'}`, clear: { startDate: '', endDate: '' } });
  }
  if (filters.continent) chips.push({ key: 'continent', label: 'continent', text: filters.continent, clear: { continent: '', country: '', city: '' } });
  if (filters.country) chips.push({ key: 'country', label: 'country', text: filters.country, clear: { country: '', city: '' } });
  if (filters.city) chips.push({ key: 'city', label: 'city', text: filters.city, clear: { city: '' } });
  if (filters.minAqi !== '' || filters.maxAqi !== '') {
    chips.push({ key: 'aqi', label: 'AQI range', text: `AQI ${filters.minAqi !== '' ? filters.minAqi : '0'}–${filters.maxAqi !== '' ? filters.maxAqi : '500'}`, clear: { minAqi: '', maxAqi: '' } });
  }

  const total = count.data?.total ?? summary.recordCount;
  const shown = count.data?.count;

  return (
    <section aria-label="Filters" className="z-20 -mx-4 mb-4 [@media(min-height:880px)]:sticky [@media(min-height:880px)]:top-0 border-b border-line bg-page/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      <div className="flex items-center justify-between gap-2 lg:hidden">
        <Button size="sm" aria-expanded={open} aria-controls="filter-panel" onClick={() => setOpen((v) => !v)} icon={<IconChevronDown size={14} className={open ? 'rotate-180' : ''} />}>
          Filters{activeCount > 0 ? ` (${activeCount})` : ''}
        </Button>
        <p className="tabular text-xs text-fg2" role="status" aria-live="polite">
          {shown != null ? `${fmt(shown)} of ${fmt(total)} records` : 'Counting records…'}
        </p>
      </div>

      <div id="filter-panel" className={`${open ? 'block' : 'hidden'} mt-3 lg:mt-0 lg:block`}>
        <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
          <Select
            label="Period"
            value={quick}
            onChange={onQuick}
            options={[
              { value: 'all', label: 'All time' },
              { value: 'last12', label: 'Last 12 months' },
              ...options.years.slice().reverse().map((y) => ({ value: y, label: y })),
              ...(quick === 'custom' ? [{ value: 'custom', label: 'Custom range' }] : []),
            ]}
          />
          <TextInput label="From" type="date" value={filters.startDate} min={summary.startDate} max={summary.endDate} onChange={(v) => setFilters({ startDate: v })} />
          <TextInput label="To" type="date" value={filters.endDate} min={summary.startDate} max={summary.endDate} onChange={(v) => setFilters({ endDate: v })} />
          <Select label="Continent" value={filters.continent} onChange={(v) => setFilters({ continent: v })} options={[{ value: '', label: 'All continents' }, ...options.continents.map((c) => ({ value: c, label: c }))]} />
          <Select label="Country" value={filters.country} onChange={(v) => setFilters({ country: v })} options={[{ value: '', label: 'All countries' }, ...countries.map((c) => ({ value: c, label: c }))]} />
          <Select label="City" value={filters.city} onChange={(v) => setFilters({ city: v })} options={[{ value: '', label: 'All cities' }, ...cities.map((c) => ({ value: c, label: c }))]} />
          <p className="tabular ml-auto hidden pb-2 text-xs text-fg2 lg:block" role="status" aria-live="polite">
            {shown != null ? `${fmt(shown)} of ${fmt(total)} records` : 'Counting records…'}
          </p>
        </div>

        <fieldset className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <legend className="sr-only">AQI category</legend>
          <span className="mr-1 inline-flex items-center gap-0.5 text-xs font-medium text-fg2">
            <span aria-hidden="true">AQI category</span>
            <TermInfo id="aqi-category" />
          </span>
          {AQI_CATEGORIES.map((c) => {
            const on = filters.categories.includes(c.key);
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggle('categories', c.key)}
                className={`inline-flex min-h-[28px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors ${
                  on ? 'border-accent bg-accent/10 text-fg' : 'border-strong text-fg2 hover:bg-surface2 hover:text-fg'
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full border border-black/20" style={{ backgroundColor: c.color }} aria-hidden="true" />
                <span>{c.label}</span>
                <span className="text-fg3">({c.min}–{c.max})</span>
              </button>
            );
          })}
        </fieldset>

        {(chips.length > 0 || filters.categories.length > 0) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5" aria-label="Active filters">
            <span className="text-xs text-fg2">Active:</span>
            {chips.map((c) => (
              <Chip key={c.key} label={c.label} onRemove={() => setFilters(c.clear)}>
                {c.text}
              </Chip>
            ))}
            {filters.categories.length > 0 && (
              <Chip label="AQI category" onRemove={() => setFilters({ categories: [] })}>
                {filters.categories.length} categor{filters.categories.length === 1 ? 'y' : 'ies'}
              </Chip>
            )}
            <Button size="sm" variant="ghost" onClick={clear}>
              Reset all
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
