import React from 'react';
import { fmt, fmtDate, fmtDateTime } from '../lib/format.js';
import { useDataset } from '../state/DatasetContext.jsx';
import { Panel } from '../components/ui/ChartCard.jsx';
import UploadWizard, { SchemaTable } from '../components/upload/UploadWizard.jsx';
import { EmptyBlock, ErrorBlock } from '../components/ui/StateView.jsx';

function History({ uploads }) {
  if (!uploads || uploads.length === 0) return <EmptyBlock title="No uploads yet" message="Files you add will be listed here." height={120} />;
  return (
    <div className="overflow-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="Upload history, scrollable">
      <table className="w-full min-w-max text-left text-sm">
        <caption className="sr-only">Upload history</caption>
        <thead className="bg-surface2 text-xs text-fg2">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">File</th>
            <th scope="col" className="px-3 py-2 font-medium">Uploaded</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Rows</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Added</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Updated</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Skipped</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {uploads.map((u) => (
            <tr key={u.id}>
              <td className="px-3 py-1.5 font-medium text-fg">{u.filename}</td>
              <td className="whitespace-nowrap px-3 py-1.5 text-fg2">{fmtDateTime(u.uploadedAt)}</td>
              <td className="tabular px-3 py-1.5 text-right text-fg">{fmt(u.received)}</td>
              <td className="tabular px-3 py-1.5 text-right text-fg">{fmt(u.inserted)}</td>
              <td className="tabular px-3 py-1.5 text-right text-fg">{fmt(u.updated)}</td>
              <td className="tabular px-3 py-1.5 text-right text-fg">{fmt(u.skipped)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function UploadPage() {
  const { dataset, status, error, refresh } = useDataset();
  const summary = dataset?.summary;
  return (
    <div className="space-y-4">
      {summary && (
        <p className="text-sm text-fg2">
          The database holds <strong className="tabular text-fg">{fmt(summary.recordCount)}</strong> records from {fmtDate(summary.startDate)} to {fmtDate(summary.endDate)}. A new file is validated first, then added to this data; records for a station and date that already exist are updated.
        </p>
      )}
      {status === 'error' && (
        <Panel>
          <ErrorBlock message={error?.message} onRetry={refresh} height={120} />
        </Panel>
      )}
      {status === 'empty' && <p className="rounded-lg bg-surface2 px-3 py-2 text-sm text-fg2">The database is empty. Upload a CSV to get started.</p>}

      <UploadWizard />

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel className="p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-fg">Upload history</h2>
          <p className="mb-3 mt-0.5 text-xs text-fg2">The most recent files added to the database.</p>
          <History uploads={dataset?.uploads} />
        </Panel>
        <Panel className="p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-fg">Expected columns</h2>
          <p className="mb-3 mt-0.5 text-xs text-fg2">Every column below is required. Other columns are removed on request. Not sure what a column means? See the Glossary tab.</p>
          <SchemaTable />
        </Panel>
      </div>
    </div>
  );
}
