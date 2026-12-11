import React, { useEffect, useRef, useState } from 'react';
import { downloadExport } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useDebounced } from '../hooks/useSize.js';
import { fmt, fmtDate } from '../lib/format.js';
import { useFilters } from '../state/FilterContext.jsx';
import { getAQICategory } from '../utils/aqiCategories.js';
import { Panel } from '../components/ui/ChartCard.jsx';
import { TermStrip } from '../components/ui/TermInfo.jsx';
import Button from '../components/ui/Button.jsx';
import { Segmented, Select, TextInput } from '../components/ui/Controls.jsx';
import { EmptyBlock, ErrorBlock, Skeleton } from '../components/ui/StateView.jsx';
import { IconChevronLeft, IconChevronRight, IconColumns, IconDownload, IconSortAsc, IconSortDesc, IconSort } from '../components/ui/Icons.jsx';

const COLUMNS = [
  { key: 'date', label: 'Date', format: (v) => fmtDate(v) },
  { key: 'city', label: 'City' },
  { key: 'country', label: 'Country' },
  { key: 'continent', label: 'Continent', hidden: true },
  { key: 'stationId', label: 'Station', hidden: true },
  { key: 'aqi', label: 'AQI', numeric: true, decimals: 0 },
  { key: 'category', label: 'AQI category', status: true },
  { key: 'pm25', label: 'PM2.5 (µg/m³)', numeric: true, decimals: 1 },
  { key: 'pm10', label: 'PM10 (µg/m³)', numeric: true, decimals: 1 },
  { key: 'no2', label: 'NO₂ (ppb)', numeric: true, decimals: 1 },
  { key: 'so2', label: 'SO₂ (ppb)', numeric: true, decimals: 1 },
  { key: 'o3', label: 'O₃ (ppb)', numeric: true, decimals: 1 },
  { key: 'co', label: 'CO (mg/m³)', numeric: true, decimals: 2 },
  { key: 'temperature', label: 'Temp (°C)', numeric: true, decimals: 1 },
  { key: 'humidity', label: 'Humidity (%)', numeric: true, decimals: 0 },
  { key: 'windSpeed', label: 'Wind (km/h)', numeric: true, decimals: 1 },
  { key: 'latitude', label: 'Latitude', numeric: true, decimals: 2, hidden: true },
  { key: 'longitude', label: 'Longitude', numeric: true, decimals: 2, hidden: true },
];

const TERM_FOR = { date: 'date', city: 'city', country: 'city', continent: 'city', stationId: 'station', aqi: 'aqi', category: 'aqi-category', pm25: 'pm25', pm10: 'pm10', no2: 'no2', so2: 'so2', o3: 'o3', co: 'co', temperature: 'temperature', humidity: 'humidity', windSpeed: 'windSpeed', latitude: 'latitude', longitude: 'longitude' };

function ColumnMenu({ visible, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <Button aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)} icon={<IconColumns size={16} />}>
        Columns
      </Button>
      {open && (
        <fieldset className="absolute right-0 z-30 mt-1 max-h-80 w-56 overflow-y-auto rounded-lg border border-line bg-surface p-2 shadow-pop">
          <legend className="sr-only">Visible columns</legend>
          {COLUMNS.map((c) => (
            <label key={c.key} className="flex min-h-[32px] cursor-pointer items-center gap-2 rounded px-2 text-sm text-fg hover:bg-surface2">
              <input type="checkbox" checked={visible.includes(c.key)} onChange={(e) => onChange(c.key, e.target.checked)} disabled={visible.length === 1 && visible.includes(c.key)} className="h-4 w-4 accent-[rgb(var(--accent))]" />
              {c.label}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

function StatusCell({ label, aqi }) {
  const cat = getAQICategory(aqi);
  if (!label || !cat) return '—';
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface2 px-2 py-0.5 text-xs text-fg2">
      <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border border-black/25" style={{ backgroundColor: cat.color }} />
      {label}
    </span>
  );
}

export default function TablePage() {
  const { filters } = useFilters();
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search, 300);
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState('50');
  const [dense, setDense] = useState('comfortable');
  const [visible, setVisible] = useState(() => COLUMNS.filter((c) => !c.hidden).map((c) => c.key));
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const filterKey = JSON.stringify(filters);
  useEffect(() => setPage(1), [filterKey, debounced, sortKey, sortDir, pageSize]);

  const q = useApi('/records', { filters, search: debounced, sortKey, sortDir, page, pageSize: Number(pageSize) });
  const data = q.data;
  const cols = COLUMNS.filter((c) => visible.includes(c.key));

  const sortBy = (key) => {
    if (key === sortKey) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(COLUMNS.find((c) => c.key === key)?.numeric ? 'desc' : 'asc');
    }
  };
  const toggleColumn = (key, on) => setVisible((v) => (on ? COLUMNS.map((c) => c.key).filter((k) => v.includes(k) || k === key) : v.filter((k) => k !== key)));
  const exportCsv = async () => {
    setExporting(true);
    setExportError('');
    try {
      await downloadExport(filters);
    } catch (error) {
      setExportError(error.message);
    } finally {
      setExporting(false);
    }
  };

  const rowH = dense === 'compact' ? 'py-1' : 'py-2.5';
  const from = data ? (data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1) : 0;
  const to = data ? Math.min(data.total, data.page * data.pageSize) : 0;

  return (
    <div className="space-y-3">
      <Panel className="flex flex-wrap items-end gap-x-3 gap-y-3 p-3">
        <TextInput label="Search city, country or station" value={search} onChange={setSearch} placeholder="e.g. Delhi" className="min-w-[220px] flex-1 sm:max-w-sm" type="search" />
        <div>
          <p className="mb-1 text-xs font-medium text-fg2">Row height</p>
          <Segmented label="Row height" value={dense} onChange={setDense} options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <ColumnMenu visible={visible} onChange={toggleColumn} />
          <button
            type="button"
            onClick={exportCsv}
            disabled={exporting}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-strong bg-surface px-3.5 text-sm font-medium text-fg hover:bg-surface2 disabled:opacity-60"
          >
            <IconDownload size={16} />
            {exporting ? 'Preparing CSV…' : 'Export CSV'}
          </button>
        </div>
        {exportError && <p role="alert" className="w-full text-sm text-bad">{exportError}</p>}
      </Panel>

      <Panel className="px-4 py-2.5">
        <TermStrip label="What do the columns mean?" ids={cols.map((c) => TERM_FOR[c.key]).filter(Boolean)} />
      </Panel>

      <Panel className="overflow-hidden">
        {q.error && !data ? (
          <ErrorBlock message={q.error.message} onRetry={q.reload} height={300} />
        ) : !data ? (
          <div className="space-y-2 p-4" role="status" aria-label="Loading records">
            {Array.from({ length: 10 }, (_, i) => (
              <Skeleton key={i} className="h-8" />
            ))}
          </div>
        ) : data.total === 0 ? (
          <EmptyBlock title={debounced ? `No records match "${debounced}"` : 'No records match the filters'} message={debounced ? 'Try a different search term or clear the search.' : 'Widen the date range or remove a filter.'} height={300} action={debounced ? <Button size="sm" onClick={() => setSearch('')}>Clear search</Button> : null} />
        ) : (
          <div className={`max-h-[68vh] overflow-auto ${q.refreshing ? 'opacity-70' : ''}`} tabIndex={0} role="region" aria-label="Records table, scrollable">
            <table className="w-full min-w-max border-collapse text-sm">
              <caption className="sr-only">
                Air quality records, page {data.page} of {data.pages}, sorted by {COLUMNS.find((c) => c.key === sortKey)?.label} {sortDir === 'asc' ? 'ascending' : 'descending'}
              </caption>
              <thead className="sticky top-0 z-10 bg-surface2 text-xs text-fg2">
                <tr>
                  {cols.map((c) => {
                    const active = c.key === sortKey;
                    return (
                      <th key={c.key} scope="col" aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className={`whitespace-nowrap border-b border-line px-3 font-medium ${c.numeric ? 'text-right' : 'text-left'}`}>
                        <button type="button" onClick={() => sortBy(c.key)} className={`inline-flex min-h-[40px] items-center gap-1 hover:text-fg ${active ? 'text-fg' : ''}`}>
                          {c.label}
                          {active ? sortDir === 'asc' ? <IconSortAsc size={14} /> : <IconSortDesc size={14} /> : <IconSort size={14} className="opacity-50" />}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.rows.map((r, i) => (
                  <tr key={`${r.stationId}-${r.date}-${i}`} className="hover:bg-surface2/60">
                    {cols.map((c) => (
                      <td key={c.key} className={`whitespace-nowrap px-3 ${rowH} ${c.numeric ? 'tabular text-right' : 'text-left'} text-fg`}>
                        {c.status ? <StatusCell label={r.category} aqi={r.aqi} /> : c.format ? c.format(r[c.key]) : c.numeric ? fmt(r[c.key], c.decimals) : (r[c.key] ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-sm text-fg2">
            <p className="tabular" role="status" aria-live="polite">
              {fmt(from)}–{fmt(to)} of {fmt(data.total)} records
            </p>
            <div className="flex items-center gap-3">
              <Select label="Rows per page" value={pageSize} onChange={setPageSize} options={[25, 50, 100, 200].map((n) => ({ value: String(n), label: `${n} per page` }))} hideLabel />
              <nav aria-label="Table pages" className="flex items-center gap-1">
                <Button size="sm" onClick={() => setPage(1)} disabled={data.page <= 1} aria-label="First page">«</Button>
                <Button size="sm" onClick={() => setPage(data.page - 1)} disabled={data.page <= 1} aria-label="Previous page" icon={<IconChevronLeft size={14} />} />
                <span className="tabular px-2 text-xs">Page {fmt(data.page)} of {fmt(data.pages)}</span>
                <Button size="sm" onClick={() => setPage(data.page + 1)} disabled={data.page >= data.pages} aria-label="Next page" icon={<IconChevronRight size={14} />} />
                <Button size="sm" onClick={() => setPage(data.pages)} disabled={data.page >= data.pages} aria-label="Last page">»</Button>
              </nav>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
