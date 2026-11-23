import React, { useMemo, useState } from 'react';
import { useApi } from '../hooks/useApi.js';
import { fmt } from '../lib/format.js';
import { METRICS, AQI_CATEGORIES, metricLabel, metricMeta, monthRange, useColors } from '../lib/metrics.js';
import { useFilters } from '../state/FilterContext.jsx';
import ChartCard, { Panel } from '../components/ui/ChartCard.jsx';
import { Segmented, Select } from '../components/ui/Controls.jsx';
import { EmptyBlock } from '../components/ui/StateView.jsx';
import { IconInfo } from '../components/ui/Icons.jsx';
import TimeSeriesChart from '../components/charts/TimeSeriesChart.jsx';
import BarRankChart from '../components/charts/BarRankChart.jsx';
import DonutChart from '../components/charts/DonutChart.jsx';
import Histogram from '../components/charts/Histogram.jsx';
import BoxPlot from '../components/charts/BoxPlot.jsx';
import ScatterPlot from '../components/charts/ScatterPlot.jsx';
import StackedBarChart from '../components/charts/StackedBarChart.jsx';
import TermInfo from '../components/ui/TermInfo.jsx';

/** Which glossary entry explains a column choice. */
const termFor = (id) => ({ category: 'aqi-category', continent: 'city', country: 'city', city: 'city', year: 'date', none: null }[id] ?? id);

/** Every column the explorer can use, with the type that drives the chart choice. */
const COLUMNS = [
  { id: 'date', label: 'Date', type: 'date' },
  { id: 'continent', label: 'Continent', type: 'category' },
  { id: 'country', label: 'Country', type: 'category' },
  { id: 'city', label: 'City', type: 'category' },
  { id: 'category', label: 'AQI category', type: 'category' },
  { id: 'year', label: 'Year', type: 'category' },
  ...METRICS.map((m) => ({ id: m.key, label: metricLabel(m), type: 'number', meta: m })),
];
const BY_ID = Object.fromEntries(COLUMNS.map((c) => [c.id, c]));
const TYPE_NAME = { date: 'a date', category: 'a category', number: 'a number' };
const FILTERABLE = ['continent', 'country', 'city'];

const COLUMN_OPTIONS = [
  { label: 'Date', options: [{ value: 'date', label: 'Date' }] },
  { label: 'Categories', options: COLUMNS.filter((c) => c.type === 'category').map((c) => ({ value: c.id, label: c.label })) },
  { label: 'Numbers', options: COLUMNS.filter((c) => c.type === 'number').map((c) => ({ value: c.id, label: c.label })) },
];
const Y_OPTIONS = [{ value: 'none', label: 'Nothing (count records)' }, ...COLUMN_OPTIONS.slice(1)];

const TYPE_LABEL = { line: 'Line chart', area: 'Line chart', bar: 'Bar chart', donut: 'Donut chart', hist: 'Histogram', box: 'Box plot', scatter: 'Scatter plot', stacked: 'Stacked bar chart' };

/** Pick the chart family from the types of the chosen columns. */
function plan(xId, yId) {
  const x = BY_ID[xId];
  const y = yId === 'none' ? null : BY_ID[yId];
  const types = [x.type, y?.type].filter(Boolean).sort();
  const key = types.join('+');
  const cat = [x, y].find((c) => c?.type === 'category');
  const num = [x, y].find((c) => c?.type === 'number');

  switch (key) {
    case 'date':
      return { kind: 'time', options: ['line'], metric: 'count', reason: 'Date alone: records per period over time.' };
    case 'date+number':
      return { kind: 'time', options: ['line'], metric: num.id, reason: `${x.label} is a date and ${num.label} is a number, so a line shows how it changes over time.` };
    case 'category':
      return { kind: 'counts', cat, options: ['bar', 'donut'], reason: `${cat.label} is a category, so a bar chart counts the records in each value.` };
    case 'category+number':
      return { kind: 'compare', cat, num, options: FILTERABLE.slice(0, 2).includes(cat.id) ? ['bar', 'box'] : ['bar'], reason: `${cat.label} is a category and ${num.label} is a number, so bars compare the groups.` };
    case 'number':
      return { kind: 'hist', num: x, options: ['hist'], reason: `${x.label} is a number, so a histogram shows how its values are spread.` };
    case 'number+number':
      return { kind: 'scatter', options: ['scatter'], reason: `Both columns are numbers, so a scatter plot shows whether they move together.` };
    case 'category+category': {
      const other = [x, y].find((c) => c.id !== 'category');
      if ([x, y].some((c) => c.id === 'category')) return { kind: 'stacked', cat: other, options: ['stacked'], reason: `AQI category with ${other.label}: stacked bars show the category mix in each group.` };
      return { kind: 'none', reason: 'Two plain categories do not make a useful chart here. Choose AQI category as one of them, or a number for the other axis.' };
    }
    default:
      return { kind: 'none', reason: `${x.label} (${TYPE_NAME[x.type]}) with ${y ? `${y.label} (${TYPE_NAME[y.type]})` : 'nothing'} has no good chart. Try a number for one of the axes.` };
  }
}

export default function ChartsPage() {
  const { filters, setFilters, toggle } = useFilters();
  const { series, continentColor } = useColors();
  const [xId, setX] = useState('date');
  const [yId, setY] = useState('aqi');
  const [granularity, setGranularity] = useState('month');
  const [agg, setAgg] = useState('mean');
  const [typeChoice, setTypeChoice] = useState('');

  const p = useMemo(() => plan(xId, yId), [xId, yId]);
  const type = p.options?.includes(typeChoice) ? typeChoice : p.options?.[0];

  const wants = (k) => p.kind === k;
  const timeQ = useApi('/timeseries', { filters, metric: p.metric, granularity }, { enabled: wants('time') });
  const countsQ = useApi('/counts', { filters, dimension: p.cat?.id, limit: 15 }, { enabled: wants('counts') });
  const cmpQ = useApi('/compare', { filters, dimension: p.cat?.id, metric: p.num?.id, agg, limit: 15, minCount: 1 }, { enabled: wants('compare') });
  const boxQ = useApi('/distribution', { filters, metric: p.num?.id, groupBy: p.cat?.id }, { enabled: wants('compare') && type === 'box' });
  const histQ = useApi('/distribution', { filters, metric: p.num?.id, groupBy: 'continent' }, { enabled: wants('hist') });
  const scX = p.kind === 'scatter' ? BY_ID[xId].id : 'aqi';
  const scY = p.kind === 'scatter' ? BY_ID[yId].id : 'aqi';
  const scatterQ = useApi('/scatter', { filters, x: scX, y: scY, colorBy: 'continent' }, { enabled: wants('scatter') });
  const stackQ = useApi('/breakdown', { filters, dimension: p.cat?.id, limit: 12 }, { enabled: wants('stacked') });

  const title = `${TYPE_LABEL[type] || 'Chart'}: ${BY_ID[xId].label}${yId !== 'none' ? ` × ${BY_ID[yId].label}` : ''}`;
  const aggLabel = { mean: 'Average', median: 'Median', max: 'Peak' }[agg];

  const filterBar = (catId) => (name) => {
    if (FILTERABLE.includes(catId)) toggle(catId, name);
    else if (catId === 'year') setFilters({ startDate: `${name}-01-01`, endDate: `${name}-12-31` });
    else if (catId === 'category') {
      const c = AQI_CATEGORIES.find((k) => k.label === name);
      if (c) toggle('categories', c.key);
    }
  };

  let card = null;
  if (p.kind === 'time') {
    const meta = p.metric === 'count' ? { label: 'Records', unit: '', decimals: 0 } : metricMeta(p.metric);
    const rows = timeQ.data?.rows || [];
    card = (
      <ChartCard why="line" title={title} subtitle={p.metric === 'count' ? 'Number of records per period.' : `Average ${meta.label} per period. Click a point to filter to it.`} query={timeQ} empty={rows.length === 0} exportName={title} height={340}
        tableData={{ columns: [{ key: 'label', label: 'Period' }, { key: 'All', label: meta.label, align: 'right', format: (v) => fmt(v, meta.decimals) }], rows }}>
        <TimeSeriesChart rows={rows} series={[{ name: 'All', color: series[0] }]} yLabel={p.metric === 'count' ? 'Records' : metricLabel(meta)} decimals={meta.decimals} height={340} brush countLabel="records"
          onPointClick={(row) => (granularity === 'month' ? setFilters(monthRange(row.key)) : granularity === 'year' ? setFilters({ startDate: `${row.key}-01-01`, endDate: `${row.key}-12-31` }) : null)}
          ariaLabel={`${title}`} />
      </ChartCard>
    );
  } else if (p.kind === 'counts') {
    const d = countsQ.data;
    const donutOk = d && d.rows.length <= 6;
    const effective = type === 'donut' && !donutOk ? 'bar' : type;
    card = (
      <ChartCard why={effective === 'donut' ? 'donut' : 'bar'} title={title} subtitle={`Number of records per ${p.cat.label.toLowerCase()}.${FILTERABLE.includes(p.cat.id) || p.cat.id === 'category' ? ' Click to filter.' : ''}`} query={countsQ} empty={!!d && d.rows.length === 0} exportName={title} height={340}
        footer={type === 'donut' && !donutOk ? 'A donut only works for 6 values or fewer, so a bar chart is shown.' : d?.hidden > 0 ? `${d.hidden} more values not shown.` : null}
        tableData={{ columns: [{ key: 'name', label: p.cat.label }, { key: 'count', label: 'Records', align: 'right', format: (v) => fmt(v) }, { key: 'share', label: 'Share', align: 'right', format: (v) => `${fmt(v, 1)}%` }], rows: d?.rows || [] }}>
        {d && effective === 'donut' ? (
          <DonutChart data={d.rows.map((r, i) => ({ key: r.name, label: r.name, color: series[i % series.length], count: r.count, share: r.share }))} total={d.total} activeKeys={[]} height={240} ariaLabel={title} />
        ) : (
          d && <BarRankChart data={d.rows.map((r) => ({ name: r.name, value: r.count, count: r.count }))} decimals={0} valueLabel="Records" countLabel="records" onBarClick={(row) => filterBar(p.cat.id)(row.name)} ariaLabel={title} />
        )}
      </ChartCard>
    );
  } else if (p.kind === 'compare') {
    const meta = p.num.meta;
    const natural = ['year', 'category'].includes(p.cat.id);
    const rows = (natural ? cmpQ.data?.natural : cmpQ.data?.highest) || [];
    const bd = boxQ.data;
    card =
      type === 'box' ? (
        <ChartCard why="boxplot" title={title} subtitle={`Spread of ${meta.label} within each ${p.cat.label.toLowerCase()}, sorted by median. Click to filter.`} query={boxQ} empty={!!bd && bd.boxes.length === 0} exportName={title}
          tableData={{ columns: [{ key: 'name', label: p.cat.label }, { key: 'median', label: 'Median', align: 'right', format: (v) => fmt(v, 1) }, { key: 'q1', label: 'Q1', align: 'right', format: (v) => fmt(v, 1) }, { key: 'q3', label: 'Q3', align: 'right', format: (v) => fmt(v, 1) }, { key: 'count', label: 'Records', align: 'right', format: (v) => fmt(v) }], rows: bd?.boxes || [] }}>
          {bd && <BoxPlot boxes={bd.boxes} meta={meta} selected={filters[p.cat.id]} onBoxClick={(b) => toggle(p.cat.id, b.name)} ariaLabel={title} />}
        </ChartCard>
      ) : (
        <ChartCard why="bar" title={title} subtitle={`${aggLabel} ${meta.label} per ${p.cat.label.toLowerCase()}. Bars start at zero.`} query={cmpQ} empty={!!cmpQ.data && rows.length === 0} exportName={title}
          tableData={{ columns: [{ key: 'name', label: p.cat.label }, { key: 'value', label: `${aggLabel} ${meta.label}`, align: 'right', format: (v) => fmt(v, meta.decimals) }, { key: 'count', label: 'Records', align: 'right', format: (v) => fmt(v) }], rows }}>
          {cmpQ.data && <BarRankChart data={rows} unit={meta.unit !== 'index' ? meta.unit : ''} decimals={meta.decimals} valueLabel={`${aggLabel} ${meta.label}`} selected={filters[p.cat.id]} onBarClick={(row) => filterBar(p.cat.id)(row.name)} ariaLabel={title} />}
        </ChartCard>
      );
  } else if (p.kind === 'hist') {
    const meta = p.num;
    const d = histQ.data;
    const m = meta.meta;
    card = (
      <ChartCard why="histogram" title={title} subtitle={`How ${m.label} values are spread.${m.key === 'aqi' ? ' Click a bar to filter to that range.' : ''}`} query={histQ} empty={!!d && d.n === 0} exportName={title}
        tableData={{ columns: [{ key: 'x0', label: 'From', align: 'right', format: (v) => fmt(v, 1) }, { key: 'x1', label: 'To (excl.)', align: 'right', format: (v) => fmt(v, 1) }, { key: 'count', label: 'Records', align: 'right', format: (v) => fmt(v) }], rows: d?.histogram || [] }}>
        {d && <Histogram bins={d.histogram} meta={m} median={d.median} onBinClick={m.key === 'aqi' ? (b) => setFilters({ minAqi: String(Math.round(b.x0)), maxAqi: String(Number.isInteger(b.x1) ? b.x1 - 1 : b.x1) }) : undefined} ariaLabel={title} />}
      </ChartCard>
    );
  } else if (p.kind === 'scatter') {
    const xm = BY_ID[xId].meta;
    const ym = BY_ID[yId].meta;
    const d = scatterQ.data;
    card = (
      <ChartCard why="scatter" title={title} subtitle={d ? (d.correlation == null ? 'Not enough variation to compute a correlation.' : `Pearson r = ${fmt(d.correlation, 2)} across ${fmt(d.n)} records. Coloured by continent.`) : 'Calculating…'} query={scatterQ} empty={!!d && d.n === 0} exportName={title} height={380}
        tableData={{ columns: [{ key: 'x', label: xm.label, align: 'right', format: (v) => fmt(v, xm.decimals) }, { key: 'y', label: ym.label, align: 'right', format: (v) => fmt(v, ym.decimals) }, { key: 'city', label: 'City' }, { key: 'date', label: 'Date' }], rows: d?.points.slice(0, 500) || [] }}>
        {d && <ScatterPlot result={d} xMeta={xm} yMeta={ym} colorFor={continentColor} height={380} ariaLabel={title} />}
      </ChartCard>
    );
  } else if (p.kind === 'stacked') {
    const d = stackQ.data;
    card = (
      <ChartCard why="stacked" title={title} subtitle="Records in each AQI category per group. Click a segment to filter." query={stackQ} empty={!!d && d.rows.length === 0} exportName={title} height={340}
        tableData={{ columns: [{ key: 'name', label: p.cat.label }, ...(d?.categories || []).map((c) => ({ key: c.key, label: c.label, align: 'right', format: (v) => fmt(v) }))], rows: d?.rows || [] }}>
        {d && <StackedBarChart rows={d.rows} categories={d.categories} activeKeys={filters.categories} onSegmentClick={(k) => toggle('categories', k)} height={340} ariaLabel={title} />}
      </ChartCard>
    );
  } else {
    card = (
      <Panel>
        <EmptyBlock title="No chart for this combination" message={p.reason} height={260} />
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <Panel className="p-4">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <Select label="Column (X axis)" value={xId} onChange={(v) => { setX(v); setTypeChoice(''); }} options={COLUMN_OPTIONS} info={<TermInfo id={termFor(xId)} />} />
          <Select label="Compare with (Y axis)" value={yId} onChange={(v) => { setY(v); setTypeChoice(''); }} options={Y_OPTIONS} info={<TermInfo id={termFor(yId)} />} />
          {p.kind === 'time' && (
            <div>
              <p className="mb-1 text-xs font-medium text-fg2">Time step</p>
              <Segmented label="Time step" value={granularity} onChange={setGranularity} options={[{ value: 'day', label: 'Daily' }, { value: 'week', label: 'Weekly' }, { value: 'month', label: 'Monthly' }, { value: 'year', label: 'Yearly' }]} />
            </div>
          )}
          {p.kind === 'compare' && <Select label="Statistic" value={agg} onChange={setAgg} options={[{ value: 'mean', label: 'Average' }, { value: 'median', label: 'Median' }, { value: 'max', label: 'Peak value' }]} />}
          {p.options?.length > 1 && (
            <div>
              <p className="mb-1 text-xs font-medium text-fg2">Chart type</p>
              <Segmented label="Chart type" value={type} onChange={setTypeChoice} options={p.options.map((o) => ({ value: o, label: { bar: 'Bars', donut: 'Donut', box: 'Box plot' }[o] || TYPE_LABEL[o] }))} />
            </div>
          )}
        </div>
        <p className="mt-3 flex items-start gap-2 text-sm text-fg2">
          <IconInfo size={16} className="mt-0.5 shrink-0" />
          <span>
            <span className="font-medium text-fg">{p.kind === 'none' ? 'No chart chosen. ' : `${TYPE_LABEL[type]} chosen automatically. `}</span>
            {p.reason}
          </span>
        </p>
      </Panel>
      {card}
    </div>
  );
}
