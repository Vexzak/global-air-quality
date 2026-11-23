import React, { useId, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { useTheme } from '../../theme/ThemeContext.jsx';
import Button from './Button.jsx';
import { EmptyBlock, ErrorBlock, LoadingBlock } from './StateView.jsx';
import { IconImage, IconTable } from './Icons.jsx';
import ChartInfo from './ChartInfo.jsx';

export function Panel({ children, className = '', as: Tag = 'section', ...rest }) {
  return (
    <Tag className={`rounded-xl border border-line bg-surface shadow-card ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Simple, accessible table used as the text alternative to a chart. */
export function DataGrid({ columns, rows, caption, maxHeight = 320 }) {
  return (
    <div className="overflow-auto rounded-lg border border-line" style={{ maxHeight }} tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full min-w-max text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-surface2 text-xs text-fg2">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={`whitespace-nowrap px-3 py-2 font-medium ${c.align === 'right' ? 'text-right' : ''}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, i) => (
            <tr key={i}>
              {columns.map((c) => (
                <td key={c.key} className={`whitespace-nowrap px-3 py-1.5 tabular text-fg ${c.align === 'right' ? 'text-right' : ''}`}>
                  {c.format ? c.format(row[c.key], row) : (row[c.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Card around a chart. It owns the loading / error / empty states, the PNG
 * export and the "view as table" alternative, so every chart behaves the same.
 *
 * - query:     result of useApi (data / loading / error / refreshing / reload)
 * - empty:     true when the loaded data has nothing to draw
 * - tableData: { columns: [{ key, label, align, format }], rows } for the table view
 */
export default function ChartCard({
  title,
  subtitle,
  actions,
  query,
  empty = false,
  emptyMessage = 'There are no records for the current filters.',
  tableData,
  exportName,
  height = 280,
  why,
  terms,
  children,
  footer,
  className = '',
}) {
  const bodyRef = useRef(null);
  const { chrome } = useTheme();
  const headingId = useId();
  const [showTable, setShowTable] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const loadingFirst = query && !query.data && !query.error;
  const failed = query && query.error && !query.data;

  const exportPng = async () => {
    if (!bodyRef.current) return;
    setExporting(true);
    setExportError('');
    try {
      const dataUrl = await toPng(bodyRef.current, {
        pixelRatio: 2,
        backgroundColor: chrome.surface,
        filter: (node) => !(node.dataset && node.dataset.exportIgnore),
      });
      const link = document.createElement('a');
      link.download = `${slug(exportName || title)}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      setExportError('The image could not be created.');
    } finally {
      setExporting(false);
    }
  };

  let body;
  if (loadingFirst) body = <LoadingBlock height={height} label={`Loading ${title}`} />;
  else if (failed) body = <ErrorBlock message={query.error.message} onRetry={query.reload} height={height} />;
  else if (empty) body = <EmptyBlock title="Nothing to chart" message={emptyMessage} height={height} />;
  else if (showTable && tableData) body = <DataGrid columns={tableData.columns} rows={tableData.rows} caption={`${title} as a table`} maxHeight={height + 40} />;
  else body = children;

  const canExport = !loadingFirst && !failed && !empty && !showTable;

  return (
    <Panel aria-labelledby={headingId} className={`flex min-w-0 flex-col p-4 sm:p-5 ${className}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id={headingId} className="text-sm font-semibold text-fg">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-xs text-fg2">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-1.5" data-export-ignore="true">
          {query?.refreshing && (
            <span className="text-xs text-fg2" role="status">
              Updating…
            </span>
          )}
          {actions}
          {why && <ChartInfo id={why} terms={terms} />}
          {tableData && !loadingFirst && !failed && !empty && (
            <Button size="sm" variant="ghost" aria-pressed={showTable} onClick={() => setShowTable((v) => !v)} icon={<IconTable size={15} />}>
              {showTable ? 'Chart' : 'Table'}
            </Button>
          )}
          {exportName !== false && (
            <Button size="sm" variant="ghost" onClick={exportPng} disabled={!canExport || exporting} aria-label={`PNG: download ${title} as an image`} icon={<IconImage size={15} />}>
              <span className="hidden sm:inline">{exporting ? 'Saving…' : 'PNG'}</span>
            </Button>
          )}
        </div>
      </div>
      <div ref={bodyRef} className={`min-h-0 flex-1 bg-surface ${query?.refreshing ? 'opacity-80' : ''}`}>
        {body}
      </div>
      {exportError && (
        <p role="alert" className="mt-2 text-xs text-bad">
          {exportError}
        </p>
      )}
      {footer && <div className="mt-3 text-xs text-fg2">{footer}</div>}
    </Panel>
  );
}
