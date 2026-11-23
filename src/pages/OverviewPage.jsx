import React from 'react';
import { useApi } from '../hooks/useApi.js';
import { fmt } from '../lib/format.js';
import { metricMeta, monthRange, useColors } from '../lib/metrics.js';
import { useFilters } from '../state/FilterContext.jsx';
import ChartCard, { Panel } from '../components/ui/ChartCard.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyBlock } from '../components/ui/StateView.jsx';
import KpiCard, { KpiSkeleton } from '../components/KpiCard.jsx';
import InsightList from '../components/InsightList.jsx';
import TimeSeriesChart from '../components/charts/TimeSeriesChart.jsx';
import DonutChart from '../components/charts/DonutChart.jsx';
import BarRankChart from '../components/charts/BarRankChart.jsx';

export default function OverviewPage() {
  const { filters, setFilters, toggle, clear, activeCount } = useFilters();
  const { series } = useColors();
  const q = useApi('/overview', { filters });
  const insights = useApi('/insights', { filters });
  const data = q.data;
  const aqi = metricMeta('aqi');

  if (data && data.count === 0) {
    return (
      <Panel className="mt-2">
        <EmptyBlock
          title="No records match these filters"
          message="Widen the date range or remove a location or category filter."
          action={
            activeCount > 0 ? (
              <Button variant="primary" onClick={clear}>
                Reset all filters
              </Button>
            ) : null
          }
          height={320}
        />
      </Panel>
    );
  }

  const trendRows = data?.monthly.rows || [];
  const trendSeries = [{ name: 'All', color: series[0] }];

  return (
    <div className="space-y-4">
      <section aria-label="Key figures" className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {data ? data.kpis.map((k) => <KpiCard key={k.key} kpi={k} />) : Array.from({ length: 6 }, (_, i) => <KpiSkeleton key={i} />)}
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ChartCard
            title="Average AQI by month"
            why="line"
            subtitle="Click a month to filter every view to it."
            query={q}
            empty={trendRows.length === 0}
            exportName="average-aqi-by-month"
            height={300}
            tableData={{
              columns: [
                { key: 'label', label: 'Month' },
                { key: 'All', label: 'Average AQI', align: 'right', format: (v) => fmt(v, 1) },
                { key: 'count', label: 'Records', align: 'right', format: (v) => fmt(v) },
              ],
              rows: trendRows,
            }}
            className="h-full"
          >
            <TimeSeriesChart
              rows={trendRows}
              series={trendSeries}
              yLabel="Average AQI"
              decimals={1}
              countLabel="records"
              height={300}
              brush
              onPointClick={(row) => setFilters(monthRange(row.key))}
              ariaLabel={`Line chart of average AQI per month, ${trendRows.length} months`}
            />
          </ChartCard>
        </div>

        <ChartCard
          title="AQI category mix"
          why="donut"
          terms={['aqi-category']}
          subtitle="Share of records per category. Click one to filter."
          query={q}
          exportName="aqi-category-mix"
          height={240}
          tableData={{
            columns: [
              { key: 'label', label: 'Category' },
              { key: 'count', label: 'Records', align: 'right', format: (v) => fmt(v) },
              { key: 'share', label: 'Share', align: 'right', format: (v) => `${fmt(v, 1)}%` },
            ],
            rows: data?.categories || [],
          }}
        >
          {data && (
            <DonutChart
              data={data.categories}
              total={data.count}
              activeKeys={filters.categories}
              onSliceClick={(key) => toggle('categories', key)}
              ariaLabel="Donut chart of the share of records in each AQI category"
            />
          )}
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Most polluted cities"
          why="bar"
          subtitle={`Average ${aqi.label}. Cities with fewer than ${data?.cities.minCount ?? 30} records are left out. Click to filter.`}
          query={q}
          empty={!!data && data.cities.highest.length === 0}
          exportName="most-polluted-cities"
          tableData={{
            columns: [
              { key: 'name', label: 'City' },
              { key: 'value', label: 'Average AQI', align: 'right', format: (v) => fmt(v, 1) },
              { key: 'count', label: 'Records', align: 'right', format: (v) => fmt(v) },
            ],
            rows: data?.cities.highest || [],
          }}
        >
          {data && (
            <BarRankChart
              data={data.cities.highest}
              unit=""
              decimals={1}
              valueLabel="Average AQI"
              selected={filters.city}
              onBarClick={(d) => toggle('city', d.name)}
              ariaLabel="Bar chart ranking the most polluted cities by average AQI"
            />
          )}
        </ChartCard>

        <ChartCard
          title="Average AQI by continent"
          why="bar"
          subtitle="Bars start at zero. Click to filter."
          query={q}
          empty={!!data && data.continents.highest.length === 0}
          exportName="aqi-by-continent"
          tableData={{
            columns: [
              { key: 'name', label: 'Continent' },
              { key: 'value', label: 'Average AQI', align: 'right', format: (v) => fmt(v, 1) },
              { key: 'count', label: 'Records', align: 'right', format: (v) => fmt(v) },
            ],
            rows: data?.continents.highest || [],
          }}
        >
          {data && (
            <BarRankChart
              data={data.continents.highest}
              decimals={1}
              valueLabel="Average AQI"
              selected={filters.continent}
              onBarClick={(d) => toggle('continent', d.name)}
              ariaLabel="Bar chart of average AQI per continent"
            />
          )}
        </ChartCard>
      </div>

      <Panel className="p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-fg">What the data says</h2>
        <p className="mb-3 mt-0.5 text-xs text-fg2">Computed from the records that match the filters.</p>
        {insights.error && !insights.data ? (
          <p role="alert" className="text-sm text-bad">
            {insights.error.message}
          </p>
        ) : !insights.data ? (
          <div className="skeleton h-24" aria-busy="true" />
        ) : insights.data.items.length === 0 ? (
          <p className="text-sm text-fg2">Not enough data for insights yet.</p>
        ) : (
          <InsightList items={insights.data.items} />
        )}
      </Panel>
    </div>
  );
}
