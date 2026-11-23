import React, { useCallback, useEffect, useState } from 'react';
import { getProblems, saveEdits } from '../../api/client.js';
import { fmt } from '../../lib/format.js';
import Button from '../ui/Button.jsx';
import Modal from '../ui/Modal.jsx';
import { ErrorBlock, Skeleton } from '../ui/StateView.jsx';
import { IconChevronLeft, IconChevronRight } from '../ui/Icons.jsx';

const PAGE = 40;

/**
 * Editable table of the rows that have blank or invalid values. Problem cells
 * are highlighted; edits are held locally until saved, then re-validated by the
 * server (which also drops fixed rows from the list).
 */
export default function ProblemEditor({ open, token, report, onReport, onClose, onSkip, onCancelUpload }) {
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState(false);
  const [fills, setFills] = useState({});

  const pending = Object.keys(edits).length;
  const remaining = report.problemRowCount;

  const load = useCallback(
    async (at) => {
      setLoading(true);
      setError('');
      try {
        const data = await getProblems(token, at, PAGE);
        // If the last rows on this page were fixed, step back instead of showing an empty page.
        if (data.rows.length === 0 && at > 0) {
          setOffset(Math.max(0, at - PAGE));
          return;
        }
        setPage(data);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    if (open) load(offset);
  }, [open, offset, load]);

  const setCell = (row, key, value) => setEdits((prev) => ({ ...prev, [`${row}|${key}`]: value }));

  const save = useCallback(
    async (extra = {}) => {
      setSaving(true);
      setError('');
      try {
        const list = Object.entries(edits).map(([id, value]) => {
          const [row, key] = id.split('|');
          return { row: Number(row), key, value };
        });
        const next = await saveEdits(token, { edits: list, ...extra });
        setEdits({});
        onReport(next);
        await load(offset);
        return next;
      } catch (e) {
        setError(e.message);
        return null;
      } finally {
        setSaving(false);
      }
    },
    [edits, token, onReport, load, offset],
  );

  const applyFill = async (key) => {
    const value = (fills[key] || '').trim();
    if (!value) return;
    await save({ fills: [{ key, value }] });
    setFills((f) => ({ ...f, [key]: '' }));
  };

  const done = async () => {
    if (pending > 0) {
      const next = await save();
      if (!next) return;
    }
    onClose();
  };

  const blankColumns = report.blanks.byColumn;
  const columns = page?.columns || [];
  const total = page?.total ?? remaining;
  const first = total === 0 ? 0 : offset + 1;
  const last = Math.min(total, offset + PAGE);

  const footer = (
      <>
        <Button variant="danger" onClick={onCancelUpload}>
          Cancel upload
        </Button>
        <Button onClick={onSkip} title="These rows will not be saved">
          Skip rows that still have problems
        </Button>
        <Button variant="primary" onClick={done} disabled={saving}>
          {saving ? 'Saving…' : pending > 0 ? `Save ${pending} change${pending === 1 ? '' : 's'} and close` : 'Done'}
        </Button>
      </>
  );

  return (
    <Modal
      open={open}
      onClose={done}
      size="xl"
      title="Fix blank and invalid values"
      description={`${fmt(remaining)} row${remaining === 1 ? '' : 's'} still need attention. Highlighted cells are blank or invalid. Type the correct value, then save.`}
      footer={footer}
    >
      {blankColumns.length > 0 && (
        <details className="mb-4 rounded-lg border border-line bg-surface2/50 p-3" open={blankColumns.length <= 3}>
          <summary className="cursor-pointer text-sm font-medium text-fg">Fill a whole column at once</summary>
          <p className="mt-1 text-xs text-fg2">Enter one value to put into every blank cell of a column. Use this only when the same value is correct for all of them.</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {blankColumns.map((c) => (
              <li key={c.key} className="flex items-end gap-2">
                <label className="min-w-0 flex-1 text-xs font-medium text-fg2">
                  {c.label} ({fmt(c.count)} blank)
                  <input
                    value={fills[c.key] || ''}
                    onChange={(e) => setFills((f) => ({ ...f, [c.key]: e.target.value }))}
                    onKeyDown={(e) => e.key === 'Enter' && applyFill(c.key)}
                    className="mt-1 min-h-[36px] w-full rounded-lg border border-strong bg-surface px-2.5 text-sm text-fg"
                    placeholder="Value for all blanks"
                  />
                </label>
                <Button size="sm" onClick={() => applyFill(c.key)} disabled={saving || !(fills[c.key] || '').trim()}>
                  Fill
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {error && !page ? (
        <ErrorBlock message={error} onRetry={() => load(offset)} height={160} />
      ) : !page ? (
        <div className="space-y-2" role="status" aria-label="Loading rows">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-9" />
          ))}
        </div>
      ) : page.total === 0 ? (
        <p role="status" className="rounded-lg bg-good/10 px-4 py-6 text-center text-sm font-medium text-good">
          Every problem is fixed. Choose Done to continue.
        </p>
      ) : (
        <>
          {error && (
            <p role="alert" className="mb-2 text-sm text-bad">
              {error}
            </p>
          )}
          <div className={`overflow-auto rounded-lg border border-line ${loading ? 'opacity-70' : ''}`} style={{ maxHeight: '46vh' }} tabIndex={0} role="region" aria-label="Rows to fix, scrollable">
            <table className="w-full min-w-max border-collapse text-sm">
              <caption className="sr-only">Rows with blank or invalid values</caption>
              <thead className="sticky top-0 z-10 bg-surface2 text-xs text-fg2">
                <tr>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Row
                  </th>
                  {columns.map((c) => (
                    <th key={c.key} scope="col" className="px-3 py-2 text-left font-medium">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {page.rows.map((r) => (
                  <tr key={r.row}>
                    <th scope="row" className="tabular px-3 py-1.5 text-right text-xs font-normal text-fg2">
                      {fmt(r.row)}
                    </th>
                    {columns.map((c) => {
                      const issue = r.issues[c.key];
                      const id = `${r.row}|${c.key}`;
                      const edited = id in edits;
                      if (!issue && !edited) {
                        return (
                          <td key={c.key} className="whitespace-nowrap px-3 py-1.5 text-fg2">
                            {r.cells[c.key] || '—'}
                          </td>
                        );
                      }
                      const value = edited ? edits[id] : r.cells[c.key] ?? '';
                      const hint = issue ? `${c.label}: ${issue.reason}` : `${c.label}: edited, not saved yet`;
                      return (
                        <td key={c.key} className="px-2 py-1">
                          <input
                            aria-label={`Row ${r.row}, ${hint}`}
                            aria-invalid={issue && !edited ? 'true' : undefined}
                            title={hint}
                            type={c.type === 'date' ? 'date' : 'text'}
                            inputMode={c.type === 'number' ? 'decimal' : undefined}
                            value={value}
                            onChange={(e) => setCell(r.row, c.key, e.target.value)}
                            placeholder={issue?.type === 'blank' ? 'Required' : ''}
                            className={`min-h-[34px] w-full min-w-[110px] rounded-md border px-2 text-sm text-fg ${
                              edited ? 'border-accent bg-accent/10' : 'border-bad bg-bad/10 placeholder:text-bad'
                            }`}
                          />
                          {issue && !edited && <span className="mt-0.5 block text-[11px] text-bad">{issue.type === 'blank' ? 'Blank' : issue.reason}</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-fg2">
            <p className="tabular" role="status" aria-live="polite">
              Showing rows {fmt(first)}–{fmt(last)} of {fmt(total)} with problems
            </p>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => save()} disabled={saving || pending === 0} variant={pending > 0 ? 'primary' : 'secondary'}>
                {saving ? 'Saving…' : pending > 0 ? `Save ${pending} change${pending === 1 ? '' : 's'}` : 'No changes to save'}
              </Button>
              <Button size="sm" aria-label="Previous rows" onClick={() => setOffset(Math.max(0, offset - PAGE))} disabled={offset === 0 || loading} icon={<IconChevronLeft size={14} />} />
              <Button size="sm" aria-label="Next rows" onClick={() => setOffset(offset + PAGE)} disabled={offset + PAGE >= total || loading} icon={<IconChevronRight size={14} />} />
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
