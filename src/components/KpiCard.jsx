import React from 'react';
import { fmt } from '../lib/format.js';
import { Panel } from './ui/ChartCard.jsx';
import Delta from './ui/Delta.jsx';
import Sparkline from './ui/Sparkline.jsx';
import ChartInfo from './ui/ChartInfo.jsx';
import TermInfo from './ui/TermInfo.jsx';

const TERM = { records: 'record', avgAqi: 'aqi', peakAqi: 'aqi', avgPm25: 'pm25', above100: 'above100', cities: 'station' };
import { Skeleton } from './ui/StateView.jsx';

export function KpiSkeleton() {
  return (
    <Panel className="p-4" aria-busy="true">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-8 w-28" />
      <Skeleton className="mt-3 h-3 w-32" />
    </Panel>
  );
}

/** Label, value, change vs a named period, and a trend line. */
export default function KpiCard({ kpi }) {
  const hasValue = typeof kpi.value === 'number' && Number.isFinite(kpi.value);
  return (
    <Panel className="flex flex-col justify-between gap-2 p-4" aria-label={kpi.label} title={kpi.hint}>
      <div>
        <div className="flex items-start justify-between gap-1">
          <h3 className="text-xs font-medium text-fg2">{kpi.label}</h3>
          {kpi.spark ? (
            <ChartInfo id="sparkline" terms={[TERM[kpi.key]]} className="-mr-2 -mt-1.5" />
          ) : (
            <TermInfo id={TERM[kpi.key]} variant="pill" align="right" className="-mr-2 -mt-1.5" />
          )}
        </div>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-[26px] font-semibold leading-tight text-fg">{hasValue ? fmt(kpi.value, kpi.decimals) : '—'}</span>
          {hasValue && kpi.unit && <span className="text-xs text-fg2">{kpi.unit}</span>}
        </div>
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <Delta delta={kpi.delta} goodDirection={kpi.goodDirection} />
          {kpi.context && <p className="truncate text-xs text-fg2">{kpi.context}</p>}
          {!kpi.delta && !kpi.context && <p className="text-xs text-fg2">{hasValue ? 'Matching the filters' : 'No data'}</p>}
        </div>
        {kpi.spark && <Sparkline values={kpi.spark} />}
      </div>
    </Panel>
  );
}
