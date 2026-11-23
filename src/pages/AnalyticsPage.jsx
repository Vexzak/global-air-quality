import React, { useEffect, useMemo, useState } from 'react';
import { useApi } from '../hooks/useApi.js';
import { fmt, fmtSigned, withUnit } from '../lib/format.js';
import { METRIC_OPTIONS, metricLabel, metricMeta, monthRange, useColors } from '../lib/metrics.js';
import { diverging, sequential } from '../theme/colors.js';
import { useTheme } from '../theme/ThemeContext.jsx';
import { useDataset } from '../state/DatasetContext.jsx';
import { useFilters } from '../state/FilterContext.jsx';
import ChartCard, { DataGrid, Panel } from '../components/ui/ChartCard.jsx';
import { Segmented, Select, Tabs } from '../components/ui/Controls.jsx';
import InsightList from '../components/InsightList.jsx';
import TermInfo, { TermStrip } from '../components/ui/TermInfo.jsx';
import TimeSeriesChart from '../components/charts/TimeSeriesChart.jsx';
import BarRankChart from '../components/charts/BarRankChart.jsx';
import StackedBarChart from '../components/charts/StackedBarChart.jsx';
import Histogram from '../components/charts/Histogram.jsx';
import BoxPlot from '../components/charts/BoxPlot.jsx';
import ScatterPlot from '../components/charts/ScatterPlot.jsx';
import Heatmap from '../components/charts/Heatmap.jsx';

const SECTIONS = [
  { id: 'trends', label: 'Trends' },
  { id: 'compare', label: 'Comparisons' },
  { id: 'distributions', label: 'Distributions' },
  { id: 'relationships', label: 'Relationships' },
  { id: 'statistics', label: 'Statistics' },
];

const DIMENSIONS = [
  { value: 'continent', label: 'Continent' },
  { value: 'country', label: 'Country' },
  { value: 'city', label: 'City' },
];
const FILTER_KEY = { continent: 'continent', country: 'country', city: 'city' };

function Controls({ children }) {
  return <div className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-xl border border-line bg-surface p-3 shadow-card">{children}</div>;
}

function strength(r) {
  const a = Math.abs(r);
  const word = a < 0.2 ? 'very weak' : a < 0.4 ? 'weak' : a < 0.6 ? 'moderate' : a < 0.8 ? 'strong' : 'very strong';
  return `${word} ${r >= 0 ? 'positive' : 'negative'}`;
}

/* ------------------------------------------------------------------ trends */

function Trends() {
  const { filters, setFilters } = useFilters();
  const { dataset } = useDataset();
  const { series, continentColor } = useColors();
  const { theme } = useTheme();
  const [metric, setMetric] = useState('aqi');
  const [granularity, setGranularity] = useState('month');
  const [split, setSplit] = useState('none');
  const meta = metricMeta(metric);
  const continents = dataset.options.continents;

  const ts = useApi('/timeseries', {
    filters,
    metric,
    granularity,
    ...(split === 'continent' ? { dimension: 'continent', values: continents } : {}),
  });
  const heat = useApi('/heatmap', { filters, metric });

  const seriesDef = useMemo(() => {
    const names = ts.data?.series || ['All'];
    return names.map((name, i) => ({ name, color: split === 'continent' ? continentColor(name) : series[0] }));
  }, [ts.data, split, continentColor, series]);

  const onPoint = (row) => {
    if (granularity === 'month') setFilters(monthRange(row.key));
    else if (granularity === 'year') setFilters({ startDate: `${row.key}-01-01`, endDate: `${row.key}-12-31` });
    else if (granularity === 'day') setFilters({ startDate: row.key, endDate: row.key });
    else {
      const end = new Date(`${row.key}T00:00:00Z`);
      end.setUTCDate(end.getUTCDate() + 6);
      setFilters({ startDate: row.key, endDate: end.toISOString().slice(0, 10) });
    }
  };

  const hm = heat.data;
  const colorOf = (v) => sequential(hm && hm.max > hm.min ? (v - hm.min) / (hm.max - hm.min) : 0.5, theme);
  const rows = ts.data?.rows || [];

  return (
    <div className="space-y-4">
      <Controls>
        <Select label="Measure" value={metric} onChange={setMetric} options={METRIC_OPTIONS} info={<TermInfo id={metric} />} />
        <div>
          <p className="mb-1 text-xs font-medium text-fg2" id="gran-label">Time step</p>
          <Segmented label="Time step" value={granularity} onChange={setGranularity} options={[{ value: 'day', label: 'Daily' }, { value: 'week', label: 'Weekly' }, { value: 'month', label: 'Monthly' }, { value: 'year', label: 'Yearly' }]} />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-fg2">Split by</p>
          <Segmented label="Split by" value={split} onChange={setSplit} options={[{ value: 'none', label: 'Nothing' }, { value: 'continent', label: 'Continent' }]} />
        </div>
      </Controls>

      <ChartCard
        title={`${meta.label} over time`}
        why="line"
        subtitle={`Average ${meta.label}${meta.unit && meta.unit !== 'index' ? ` in ${meta.unit}` : ''} per ${granularity}. Click a point to filter to that period. Drag the slider below to zoom.`}
        query={ts}
        empty={rows.length === 0}
        exportName={`${metric}-over-time`}
        height={320}
        tableData={{
          columns: [{ key: 'label', label: 'Period' }, ...seriesDef.map((s) => ({ key: s.name, label: s.name === 'All' ? `Average ${meta.label}` : s.name, align: 'right', format: (v) => fmt(v, meta.decimals) }))],
          rows,
        }}
      >
        <TimeSeriesChart rows={rows} series={seriesDef} unit="" yLabel={metricLabel(meta)} decimals={meta.decimals} height={320} brush onPointClick={onPoint} countLabel="records" ariaLabel={`Line chart of ${meta.label} per ${granularity}`} />
      </ChartCard>

      <ChartCard
        title={`Seasonality: ${meta.label} by month and year`}
        why="heatmap"
        subtitle="Darker cells are higher. Click a cell to filter to that month."
        query={heat}
        empty={!!hm && hm.rows.length === 0}
        exportName={`${metric}-seasonality`}
        height={260}
      >
        {hm && (
          <Heatmap
            rowHeader="Year"
            columns={hm.months}
            rows={hm.rows.map((r) => ({ label: r.year, cells: r.cells.map((c) => ({ value: c.value, title: `${r.year} ${c.month}: ${c.value == null ? 'no data' : withUnit(c.value, meta)} (${fmt(c.count)} records)` })) }))}
            colorOf={colorOf}
            format={(v) => fmt(v, meta.decimals > 1 ? 1 : 0)}
            onCellClick={(row, i) => setFilters(monthRange(`${row.label}-${String(i + 1).padStart(2, '0')}`))}
            legend={{ minLabel: fmt(hm.min, 1), maxLabel: fmt(hm.max, 1), stops: [0, 0.25, 0.5, 0.75, 1].map((t) => sequential(t, theme)), caption: `average ${meta.label}` }}
            ariaLabel={`Heatmap of average ${meta.label} by month and year`}
          />
        )}
      </ChartCard>
    </div>
  );
}

/* ------------------------------------------------------------------ compare */

function Compare() {
  const { filters, toggle } = useFilters();
  const { slot } = useColors();
  const [dimension, setDimension] = useState('country');
  const [metric, setMetric] = useState('aqi');
  const [agg, setAgg] = useState('mean');
  const [mixBy, setMixBy] = useState('year');
  const [percent, setPercent] = useState(false);
  const [picked, setPicked] = useState([]);
  const meta = metricMeta(metric);
  const aggLabel = { mean: 'Average', median: 'Median', max: 'Peak' }[agg];

  const cmp = useApi('/compare', { filters, dimension, metric, agg, limit: 10 });
  const mix = useApi('/breakdown', { filters, dimension: mixBy, limit: 10 });

  // Default the location comparison to the three highest groups; reset when the dimension changes.
  useEffect(() => {
    setPicked([]);
  }, [dimension]);
  const effectivePicked = picked.length > 0 ? picked : (cmp.data?.highest || []).slice(0, 3).map((d) => d.name);
  const lines = useApi('/timeseries', { filters, metric, granularity: 'month', dimension, values: effectivePicked }, { enabled: effectivePicked.length > 0 });
  const addable = (cmp.data?.all || []).map((d) => d.name).filter((n) => !effectivePicked.includes(n));

  const filterKey = FILTER_KEY[dimension];
  const barTable = (rows) => ({
    columns: [{ key: 'name', label: DIMENSIONS.find((d) => d.value === dimension).label }, { key: 'value', label: `${aggLabel} ${meta.label}`, align: 'right', format: (v) => fmt(v, meta.decimals) }, { key: 'count', label: 'Records', align: 'right', format: (v) => fmt(v) }],
    rows,
  });
  const note = cmp.data && cmp.data.excluded > 0 ? `${cmp.data.excluded} ${cmp.data.excluded === 1 ? 'group has' : 'groups have'} fewer than ${cmp.data.minCount} records and ${cmp.data.excluded === 1 ? 'is' : 'are'} left out.` : null;

  return (
    <div className="space-y-4">
      <Controls>
        <div>
          <p className="mb-1 text-xs font-medium text-fg2">Compare</p>
          <Segmented label="Compare by" value={dimension} onChange={setDimension} options={DIMENSIONS} />
        </div>
        <Select label="Measure" value={metric} onChange={setMetric} options={METRIC_OPTIONS} info={<TermInfo id={metric} />} />
        <Select label="Statistic" value={agg} onChange={setAgg} options={[{ value: 'mean', label: 'Average' }, { value: 'median', label: 'Median' }, { value: 'max', label: 'Peak value' }]} />
      </Controls>

      <div className="grid gap-4 lg:grid-cols-2">
        {[
          ['highest', `Highest ${meta.label}`, 'Top 10'],
          ['lowest', `Lowest ${meta.label}`, 'Bottom 10'],
        ].map(([key, title, sub]) => (
          <ChartCard key={key} why="bar" title={title} subtitle={`${sub} by ${aggLabel.toLowerCase()} ${meta.label}. Click a bar to filter.`} query={cmp} empty={!!cmp.data && cmp.data[key].length === 0} exportName={`${key}-${metric}-by-${dimension}`} tableData={barTable(cmp.data?.[key] || [])} footer={note}>
            {cmp.data && (
              <BarRankChart
                data={cmp.data[key]}
                unit={meta.unit !== 'index' ? meta.unit : ''}
                decimals={meta.decimals}
                valueLabel={`${aggLabel} ${meta.label}`}
                selected={filters[filterKey]}
                onBarClick={(d) => toggle(filterKey, d.name)}
                ariaLabel={`Bar chart of the ${sub.toLowerCase()} ${dimension}s by ${meta.label}`}
              />
            )}
          </ChartCard>
        ))}
      </div>

      <ChartCard
        title="AQI category mix"
        why="stacked"
        terms={['aqi-category']}
        subtitle="How records split across AQI categories. Click a segment to filter by that category."
        query={mix}
        empty={!!mix.data && mix.data.rows.length === 0}
        exportName={`aqi-mix-by-${mixBy}`}
        height={320}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented label="Group by" value={mixBy} onChange={setMixBy} options={[{ value: 'year', label: 'Year' }, { value: 'continent', label: 'Continent' }, { value: 'country', label: 'Country' }]} />
            <Segmented label="Scale" value={percent ? 'pct' : 'count'} onChange={(v) => setPercent(v === 'pct')} options={[{ value: 'count', label: 'Counts' }, { value: 'pct', label: '100%' }]} />
          </div>
        }
        tableData={{
          columns: [{ key: 'name', label: 'Group' }, ...(mix.data?.categories || []).map((c) => ({ key: c.key, label: c.label, align: 'right', format: (v) => fmt(v) })), { key: 'total', label: 'Total', align: 'right', format: (v) => fmt(v) }],
          rows: mix.data?.rows || [],
        }}
        footer={mix.data?.hidden > 0 ? `Showing the ${mix.data.rows.length} largest of ${mix.data.rows.length + mix.data.hidden} groups.` : null}
      >
        {mix.data && <StackedBarChart rows={mix.data.rows} categories={mix.data.categories} percent={percent} activeKeys={filters.categories} onSegmentClick={(key) => toggle('categories', key)} height={320} ariaLabel={`Stacked bar chart of AQI categories by ${mixBy}`} />}
      </ChartCard>

      <ChartCard
        title={`Compare ${DIMENSIONS.find((d) => d.value === dimension).label.toLowerCase()}s over time`}
        why="line"
        subtitle={`Monthly average ${meta.label} for up to 5 selections.`}
        query={lines}
        empty={!!lines.data && lines.data.rows.length === 0}
        exportName={`compare-${dimension}-${metric}`}
        height={300}
        actions={
          <div className="flex items-end gap-2">
            <Select label="Add to comparison" hideLabel value="" onChange={(v) => v && setPicked([...effectivePicked, v].slice(0, 5))} disabled={effectivePicked.length >= 5 || addable.length === 0} options={[{ value: '', label: 'Add…' }, ...addable.map((n) => ({ value: n, label: n }))]} />
          </div>
        }
        tableData={{ columns: [{ key: 'label', label: 'Month' }, ...effectivePicked.map((n) => ({ key: n, label: n, align: 'right', format: (v) => fmt(v, meta.decimals) }))], rows: lines.data?.rows || [] }}
      >
        <div className="mb-2 flex flex-wrap gap-1.5" aria-label="Selected for comparison">
          {effectivePicked.map((n, i) => (
            <span key={n} className="inline-flex items-center gap-1.5 rounded-full border border-strong bg-surface2 py-0.5 pl-2 pr-1 text-xs text-fg">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: slot(i) }} />
              {n}
              <button type="button" aria-label={`Remove ${n} from comparison`} onClick={() => setPicked(effectivePicked.filter((x) => x !== n))} disabled={effectivePicked.length <= 1} className="rounded-full px-1 text-fg2 hover:bg-line disabled:opacity-40">
                ×
              </button>
            </span>
          ))}
        </div>
        {lines.data && <TimeSeriesChart rows={lines.data.rows} series={effectivePicked.map((n, i) => ({ name: n, color: slot(i) }))} yLabel={metricLabel(meta)} decimals={meta.decimals} height={300} brush countLabel="records" ariaLabel={`Line chart comparing monthly ${meta.label}`} />}
      </ChartCard>
    </div>
  );
}

/* ------------------------------------------------------------ distributions */

function Distributions() {
  const { filters, toggle, setFilters } = useFilters();
  const [metric, setMetric] = useState('aqi');
  const [groupBy, setGroupBy] = useState('continent');
  const meta = metricMeta(metric);
  const dist = useApi('/distribution', { filters, metric, groupBy });
  const d = dist.data;
  const onBin = metric === 'aqi' ? (bin) => setFilters({ minAqi: String(Math.round(bin.x0)), maxAqi: String(Number.isInteger(bin.x1) ? bin.x1 - 1 : bin.x1) }) : undefined;

  return (
    <div className="space-y-4">
      <Controls>
        <Select label="Measure" value={metric} onChange={setMetric} options={METRIC_OPTIONS} info={<TermInfo id={metric} />} />
        <div>
          <p className="mb-1 text-xs font-medium text-fg2">Box plots by</p>
          <Segmented label="Box plots by" value={groupBy} onChange={setGroupBy} options={[{ value: 'continent', label: 'Continent' }, { value: 'country', label: 'Country' }]} />
        </div>
        {d && d.n > 0 && (
          <p className="tabular ml-auto text-sm text-fg2">
            n = {fmt(d.n)} · mean {fmt(d.mean, meta.decimals)} · median {fmt(d.median, meta.decimals)}
          </p>
        )}
      </Controls>

      <ChartCard
        title={`Distribution of ${meta.label}`}
        why="histogram"
        terms={['median']}
        subtitle={`How many records fall in each ${meta.label} range.${onBin ? ' Click a bar to filter to that range.' : ''}`}
        query={dist}
        empty={!!d && d.n === 0}
        exportName={`${metric}-histogram`}
        tableData={{ columns: [{ key: 'x0', label: 'From', align: 'right', format: (v) => fmt(v, 1) }, { key: 'x1', label: 'To (excl.)', align: 'right', format: (v) => fmt(v, 1) }, { key: 'count', label: 'Records', align: 'right', format: (v) => fmt(v) }], rows: d?.histogram || [] }}
      >
        {d && <Histogram bins={d.histogram} meta={meta} median={d.median} onBinClick={onBin} ariaLabel={`Histogram of ${meta.label}`} />}
      </ChartCard>

      <ChartCard
        title={`${meta.label} spread by ${groupBy}`}
        why="boxplot"
        terms={['quartile']}
        subtitle={`Sorted by median. Click a ${groupBy} to filter.`}
        query={dist}
        empty={!!d && d.boxes.length === 0}
        exportName={`${metric}-boxplot-by-${groupBy}`}
        tableData={{
          columns: [{ key: 'name', label: groupBy === 'country' ? 'Country' : 'Continent' }, ...['whiskerLo', 'q1', 'median', 'q3', 'whiskerHi'].map((k, i) => ({ key: k, label: ['Low whisker', 'Q1', 'Median', 'Q3', 'High whisker'][i], align: 'right', format: (v) => fmt(v, 1) })), { key: 'count', label: 'Records', align: 'right', format: (v) => fmt(v) }],
          rows: d?.boxes || [],
        }}
        footer={d?.hiddenGroups > 0 ? `${d.hiddenGroups} more groups not shown.` : null}
      >
        {d && <BoxPlot boxes={d.boxes} meta={meta} selected={filters[groupBy]} onBoxClick={(b) => toggle(groupBy, b.name)} ariaLabel={`Box plots of ${meta.label} by ${groupBy}`} />}
      </ChartCard>
    </div>
  );
}

/* ------------------------------------------------------------ relationships */

function Relationships() {
  const { filters } = useFilters();
  const { continentColor, series } = useColors();
  const { theme } = useTheme();
  const [x, setX] = useState('pm25');
  const [y, setY] = useState('aqi');
  const [colorBy, setColorBy] = useState('continent');
  const xm = metricMeta(x);
  const ym = metricMeta(y);

  const sc = useApi('/scatter', { filters, x, y, colorBy: colorBy === 'none' ? '' : colorBy });
  const corr = useApi('/correlations', { filters });
  const r = sc.data?.correlation;
  const cm = corr.data;

  return (
    <div className="space-y-4">
      <Controls>
        <Select label="X axis" value={x} onChange={setX} options={METRIC_OPTIONS} info={<TermInfo id={x} />} />
        <Select label="Y axis" value={y} onChange={setY} options={METRIC_OPTIONS} info={<TermInfo id={y} />} />
        <div>
          <p className="mb-1 text-xs font-medium text-fg2">Colour by</p>
          <Segmented label="Colour by" value={colorBy} onChange={setColorBy} options={[{ value: 'continent', label: 'Continent' }, { value: 'none', label: 'Nothing' }]} />
        </div>
      </Controls>

      <ChartCard
        title={`${ym.label} vs ${xm.label}`}
        why="scatter"
        terms={['pearson']}
        subtitle={sc.data ? (r == null ? 'Not enough variation to compute a correlation.' : `Pearson r = ${fmt(r, 2)} (${strength(r)}) across ${fmt(sc.data.n)} records. Each ${fmt(1, 0)} ${xm.unit !== 'index' ? xm.unit : ''} of ${xm.label} goes with ${fmtSigned(sc.data.slope, 2)} ${ym.label}. Correlation is not causation.`) : 'Calculating…'}
        query={sc}
        empty={!!sc.data && sc.data.n === 0}
        exportName={`${y}-vs-${x}`}
        height={360}
        tableData={{ columns: [{ key: 'x', label: xm.label, align: 'right', format: (v) => fmt(v, xm.decimals) }, { key: 'y', label: ym.label, align: 'right', format: (v) => fmt(v, ym.decimals) }, { key: 'city', label: 'City' }, { key: 'date', label: 'Date' }], rows: sc.data?.points.slice(0, 500) || [] }}
        footer={sc.data && sc.data.shown < sc.data.n ? `Showing an evenly spaced sample of ${fmt(sc.data.shown)} of ${fmt(sc.data.n)} points; the trend line and r use all of them.` : null}
      >
        {sc.data && <ScatterPlot result={sc.data} xMeta={xm} yMeta={ym} colorFor={(g) => (colorBy === 'none' ? series[0] : continentColor(g))} height={360} ariaLabel={`Scatter plot of ${ym.label} against ${xm.label}`} />}
      </ChartCard>

      <ChartCard
        title="Correlation between measures"
        why="correlation"
        terms={['pearson']}
        subtitle="Red = rise together, blue = move in opposite directions, gray = no linear link. Click a cell to plot that pair."
        query={corr}
        empty={!!cm && cm.n === 0}
        exportName="correlation-matrix"
      >
        {cm && (
          <Heatmap
            columns={cm.metrics.map((m) => m.label)}
            rows={cm.metrics.map((m, i) => ({ label: m.label, cells: cm.matrix[i].map((v, j) => ({ value: v, title: `${m.label} vs ${cm.metrics[j].label}: r = ${v == null ? 'n/a' : fmt(v, 2)}` })) }))}
            colorOf={(v) => diverging(v, theme)}
            format={(v) => fmt(v, 2)}
            cellMinWidth={52}
            onCellClick={(row, j) => {
              const keyOf = (label) => cm.metrics.find((m) => m.label === label).key;
              setX(cm.metrics[j].key);
              setY(keyOf(row.label));
            }}
            legend={{ minLabel: '−1', maxLabel: '+1', stops: [-1, -0.5, 0, 0.5, 1].map((v) => diverging(v, theme)), caption: 'Pearson r' }}
            ariaLabel="Correlation matrix of all measures"
          />
        )}
      </ChartCard>
    </div>
  );
}

/* ---------------------------------------------------------------- statistics */

function Statistics() {
  const { filters } = useFilters();
  const stats = useApi('/summary', { filters });
  const insights = useApi('/insights', { filters });
  const columns = [
    { key: 'label', label: 'Measure', format: (v, row) => `${v}${row.unit && row.unit !== 'index' ? ` (${row.unit})` : ''}` },
    { key: 'count', label: 'Values', align: 'right', format: (v) => fmt(v) },
    { key: 'missing', label: 'Missing', align: 'right', format: (v) => fmt(v) },
    ...['mean', 'std', 'min', 'q1', 'median', 'q3', 'max'].map((k, i) => ({ key: k, label: ['Mean', 'Std dev', 'Min', '25%', 'Median', '75%', 'Max'][i], align: 'right', format: (v, row) => fmt(v, row.decimals) })),
  ];
  return (
    <div className="space-y-4">
      <ChartCard title="Summary statistics" subtitle="Every measure for the records that match the filters." query={stats} empty={!!stats.data && stats.data[0]?.count === 0} exportName={false} height={320}>
        {stats.data && (
          <>
            <TermStrip label="What do these mean?" ids={['pm25', 'pm10', 'no2', 'so2', 'o3', 'co', 'aqi', 'temperature', 'humidity', 'windSpeed', 'mean', 'std', 'quartile', 'median']} className="mb-3" />
            <DataGrid columns={columns} rows={stats.data} caption="Summary statistics per measure" maxHeight={460} />
          </>
        )}
      </ChartCard>
      <Panel className="p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-fg">Findings</h2>
        <p className="mb-3 mt-0.5 text-xs text-fg2">Year-over-year comparisons only use years with all 12 months of data.</p>
        {!insights.data ? <div className="skeleton h-24" aria-busy="true" /> : insights.data.items.length === 0 ? <p className="text-sm text-fg2">Not enough data for findings.</p> : <InsightList items={insights.data.items} />}
      </Panel>
    </div>
  );
}

export default function AnalyticsPage() {
  const [section, setSection] = useState(() => {
    try {
      return sessionStorage.getItem('aq-analytics-tab') || 'trends';
    } catch {
      return 'trends';
    }
  });
  const choose = (id) => {
    setSection(id);
    try {
      sessionStorage.setItem('aq-analytics-tab', id);
    } catch {
      /* remembering the tab is optional */
    }
  };
  const Body = { trends: Trends, compare: Compare, distributions: Distributions, relationships: Relationships, statistics: Statistics }[section] || Trends;
  return (
    <div className="space-y-4">
      <Tabs label="Analytics sections" items={SECTIONS} value={section} onChange={choose} idPrefix="analytics" />
      <div role="tabpanel" id={`analytics-panel-${section}`} aria-labelledby={`analytics-${section}`} tabIndex={0}>
        <Body />
      </div>
    </div>
  );
}
