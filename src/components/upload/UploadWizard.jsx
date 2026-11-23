import React, { useCallback, useRef, useState } from 'react';
import { cancelUpload, commitUpload, stageUpload } from '../../api/client.js';
import { FIELD_SPECS } from '../../config/datasetConfig.js';
import { BY_ID, COLUMN_GUIDE } from '../../lib/glossary.js';
import { fmt } from '../../lib/format.js';
import { setRoute } from '../../lib/route.js';
import { useDataset } from '../../state/DatasetContext.jsx';
import Button from '../ui/Button.jsx';
import { Panel } from '../ui/ChartCard.jsx';
import Modal from '../ui/Modal.jsx';
import { Skeleton } from '../ui/StateView.jsx';
import { IconAlert, IconCheck, IconFile, IconInfo, IconUpload } from '../ui/Icons.jsx';
import ProblemEditor from './ProblemEditor.jsx';

/* -------------------------------------------------------------- small pieces */

function Check({ state, title, children, action }) {
  const icon = state === 'ok' ? <IconCheck size={16} /> : state === 'bad' ? <IconAlert size={16} /> : state === 'warn' ? <IconAlert size={16} /> : <IconInfo size={16} />;
  const tone = state === 'ok' ? 'bg-good/15 text-good' : state === 'bad' ? 'bg-bad/15 text-bad' : state === 'warn' ? 'bg-warn/15 text-warn' : 'bg-surface2 text-fg2';
  const label = { ok: 'Passed', bad: 'Needs attention', warn: 'Needs your decision', info: 'Note' }[state];
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${tone}`}>
        {icon}
        <span className="sr-only">{label}:</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-fg">{title}</p>
        {children && <div className="mt-0.5 text-sm text-fg2">{children}</div>}
      </div>
      {action}
    </li>
  );
}

function Dropzone({ onFile, disabled }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const pick = (file) => file && onFile(file);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) pick(e.dataTransfer.files?.[0]);
      }}
      className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors ${over ? 'border-accent bg-accent/10' : 'border-strong bg-surface'}`}
    >
      <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface2 text-fg2">
        <IconUpload size={22} />
      </span>
      <p className="text-sm font-semibold text-fg">Drop a CSV file here</p>
      <p className="mt-1 text-sm text-fg2">or choose one from your computer. Nothing is saved until you confirm.</p>
      <Button variant="primary" className="mt-4" disabled={disabled} onClick={() => input.current?.click()} icon={<IconFile size={16} />}>
        Choose CSV file
      </Button>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        aria-label="Choose a CSV file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          pick(file);
        }}
      />
    </div>
  );
}

function PreviewTable({ preview }) {
  if (!preview.rows.length) return <p className="text-sm text-fg2">There are no valid rows to preview yet.</p>;
  return (
    <div className="overflow-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="Data preview, scrollable">
      <table className="w-full min-w-max text-left text-sm">
        <caption className="sr-only">Preview of the first {preview.rows.length} valid rows</caption>
        <thead className="bg-surface2 text-xs text-fg2">
          <tr>
            <th scope="col" className="px-3 py-2 text-right font-medium">Row</th>
            {preview.columns.map((c) => (
              <th key={c.key} scope="col" className="whitespace-nowrap px-3 py-2 font-medium">{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {preview.rows.map((r) => (
            <tr key={r.row}>
              <th scope="row" className="tabular px-3 py-1.5 text-right text-xs font-normal text-fg2">{fmt(r.row)}</th>
              {preview.columns.map((c) => (
                <td key={c.key} className="tabular whitespace-nowrap px-3 py-1.5 text-fg">{r.cells[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* -------------------------------------------------------------------- wizard */

export default function UploadWizard() {
  const { replace } = useDataset();
  const [phase, setPhase] = useState('select'); // select | validating | review | committing | done
  const [file, setFile] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null); // missing | unrecognized | blank | invalid | editor
  const [removeUnknown, setRemoveUnknown] = useState(false);
  const [skipProblems, setSkipProblems] = useState(false);
  const [result, setResult] = useState(null);

  const reset = useCallback(
    (token) => {
      if (token) cancelUpload(token);
      setPhase('select');
      setFile(null);
      setReport(null);
      setError('');
      setModal(null);
      setRemoveUnknown(false);
      setSkipProblems(false);
      setResult(null);
    },
    [],
  );

  const nextModal = (r, removed) => {
    if (r.columns.unrecognized.length > 0 && !removed) return 'unrecognized';
    if (r.blanks.cellCount > 0) return 'blank';
    if (r.invalid.cellCount > 0) return 'invalid';
    return null;
  };

  const onFile = async (picked) => {
    setError('');
    if (!/\.csv$/i.test(picked.name) && picked.type !== 'text/csv') {
      setError('Only CSV files can be uploaded. Choose a file ending in .csv.');
      return;
    }
    if (picked.size === 0) {
      setError('That file is empty.');
      return;
    }
    setFile(picked);
    setPhase('validating');
    try {
      const r = await stageUpload(picked);
      if (r.columns.missing.length > 0) {
        setReport(r);
        setPhase('select');
        setModal('missing');
        return;
      }
      setReport(r);
      setPhase('review');
      setModal(nextModal(r, false));
    } catch (e) {
      setError(e.message);
      setPhase('select');
    }
  };

  const confirm = async () => {
    setPhase('committing');
    setError('');
    try {
      const { ingest, dataset } = await commitUpload(report.token, { removeUnknownColumns: removeUnknown, skipProblemRows: skipProblems });
      replace(dataset);
      setResult(ingest);
      setPhase('done');
    } catch (e) {
      setError(e.message);
      setPhase(e.status === 410 ? 'select' : 'review');
    }
  };

  const problemsLeft = report ? report.problemRowCount > 0 && !skipProblems : false;
  const unrecognizedPending = report ? report.columns.unrecognized.length > 0 && !removeUnknown : false;
  const writable = report ? report.willInsert + report.willUpdate : 0;
  const canConfirm = report && !problemsLeft && !unrecognizedPending && writable > 0;

  /* ---- modals -------------------------------------------------------------- */
  const cancelAll = () => reset(report?.token);

  const modals = report && (
    <>
      <Modal
        open={modal === 'missing'}
        onClose={() => reset(null)}
        title="Required columns are missing"
        description="The file cannot be uploaded because the system needs these columns and they were not found."
        tone="danger"
        footer={<Button variant="primary" onClick={() => reset(null)} data-autofocus>Choose another file</Button>}
      >
        <ul className="grid gap-1 sm:grid-cols-2">
          {report.columns.missing.map((c) => (
            <li key={c} className="rounded bg-bad/10 px-2 py-1 font-mono text-xs text-bad">{c}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-fg2">Check the header row of your CSV. Column names are not case sensitive, but spelling must match.</p>
      </Modal>

      <Modal
        open={modal === 'unrecognized'}
        onClose={cancelAll}
        dismissible={false}
        title="Some columns in your file are not recognized by the system."
        description="These columns do not exist in the system's defined columns, so they cannot be stored."
        footer={
          <>
            <Button variant="danger" onClick={cancelAll}>Cancel upload</Button>
            <Button
              variant="primary"
              data-autofocus
              onClick={() => {
                setRemoveUnknown(true);
                setModal(nextModal(report, true));
              }}
            >
              Continue and remove the excess columns
            </Button>
          </>
        }
      >
        <p className="mb-2 text-sm font-medium text-fg">{fmt(report.columns.unrecognized.length)} unrecognized column{report.columns.unrecognized.length === 1 ? '' : 's'}:</p>
        <ul className="flex flex-wrap gap-1.5">
          {report.columns.unrecognized.map((c) => (
            <li key={c} className="rounded bg-warn/15 px-2 py-1 font-mono text-xs text-fg">{c}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-fg2">Continuing removes only these columns. All other columns and every row are kept.</p>
      </Modal>

      <Modal
        open={modal === 'blank'}
        onClose={cancelAll}
        dismissible={false}
        title="Some fields in your file are blank."
        description="Every column is required, so blank cells have to be filled in before the data can be saved."
        footer={
          <>
            <Button variant="danger" onClick={cancelAll}>Cancel upload</Button>
            <Button variant="primary" data-autofocus onClick={() => setModal('editor')}>Manually input the missing data</Button>
          </>
        }
      >
        <p className="text-sm text-fg">
          <strong className="tabular">{fmt(report.blanks.rowCount)}</strong> row{report.blanks.rowCount === 1 ? '' : 's'} affected, <strong className="tabular">{fmt(report.blanks.cellCount)}</strong> blank cell{report.blanks.cellCount === 1 ? '' : 's'}.
        </p>
        <table className="mt-3 w-full text-sm">
          <caption className="sr-only">Blank cells per column</caption>
          <thead className="text-xs text-fg2">
            <tr>
              <th scope="col" className="py-1 text-left font-medium">Column</th>
              <th scope="col" className="py-1 text-right font-medium">Blank cells</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {report.blanks.byColumn.map((c) => (
              <tr key={c.key}>
                <td className="py-1.5 text-fg">{c.label} <span className="font-mono text-xs text-fg2">({c.column})</span></td>
                <td className="tabular py-1.5 text-right text-fg">{fmt(c.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {report.invalid.cellCount > 0 && <p className="mt-3 text-sm text-fg2">The table will also show {fmt(report.invalid.cellCount)} invalid value{report.invalid.cellCount === 1 ? '' : 's'}.</p>}
      </Modal>

      <Modal
        open={modal === 'invalid'}
        onClose={cancelAll}
        dismissible={false}
        title="Some values in your file are invalid."
        description="These values have the wrong data type or are outside the allowed range."
        footer={
          <>
            <Button variant="danger" onClick={cancelAll}>Cancel upload</Button>
            <Button
              onClick={() => {
                setSkipProblems(true);
                setModal(null);
              }}
            >
              Skip these rows
            </Button>
            <Button variant="primary" data-autofocus onClick={() => setModal('editor')}>Fix them manually</Button>
          </>
        }
      >
        <p className="text-sm text-fg">
          <strong className="tabular">{fmt(report.invalid.rowCount)}</strong> row{report.invalid.rowCount === 1 ? '' : 's'} affected.
        </p>
        <table className="mt-3 w-full text-sm">
          <caption className="sr-only">Invalid values per column</caption>
          <thead className="text-xs text-fg2">
            <tr>
              <th scope="col" className="py-1 text-left font-medium">Column</th>
              <th scope="col" className="py-1 text-left font-medium">Problem</th>
              <th scope="col" className="py-1 text-right font-medium">Cells</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {report.invalid.byColumn.map((c) => (
              <tr key={c.key}>
                <td className="py-1.5 text-fg">{c.label}</td>
                <td className="py-1.5 text-fg2">{c.reason}{c.example ? <> (e.g. <span className="font-mono text-xs">{c.example}</span>)</> : null}</td>
                <td className="tabular py-1.5 text-right text-fg">{fmt(c.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Modal>

      {report.token && (
        <ProblemEditor
          open={modal === 'editor'}
          token={report.token}
          report={report}
          onReport={setReport}
          onClose={() => setModal(null)}
          onSkip={() => {
            setSkipProblems(true);
            setModal(null);
          }}
          onCancelUpload={cancelAll}
        />
      )}
    </>
  );

  /* ---- phases -------------------------------------------------------------- */
  if (phase === 'done' && result) {
    return (
      <Panel className="p-6" aria-live="polite">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-good/15 text-good">
            <IconCheck size={20} />
          </span>
          <div>
            <h2 className="text-base font-semibold text-fg">Upload complete</h2>
            <p className="mt-1 text-sm text-fg2">
              {result.filename} was added to the database and every chart now includes it.
            </p>
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Added', result.inserted],
            ['Updated', result.updated],
            ['Skipped', result.skippedTotal],
            ['Rows in file', result.received],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-line bg-surface2/50 p-3">
              <dt className="text-xs text-fg2">{label}</dt>
              <dd className="tabular text-xl font-semibold text-fg">{fmt(value)}</dd>
            </div>
          ))}
        </dl>
        {result.removedColumns?.length > 0 && <p className="mt-3 text-sm text-fg2">Removed columns: {result.removedColumns.join(', ')}.</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => setRoute({ tab: 'overview', query: '' })}>View the dashboard</Button>
          <Button onClick={() => reset(null)}>Upload another file</Button>
        </div>
      </Panel>
    );
  }

  if (phase === 'validating' || phase === 'committing') {
    return (
      <Panel className="p-6" role="status" aria-live="polite">
        <h2 className="text-base font-semibold text-fg">{phase === 'validating' ? 'Checking your file…' : 'Saving to the database…'}</h2>
        <p className="mt-1 text-sm text-fg2">
          {phase === 'validating' ? `Looking for blank fields, unrecognized columns, wrong data types and duplicates in ${file?.name}.` : 'Adding the validated rows. This takes a few seconds for large files.'}
        </p>
        <div className="mt-4 space-y-2">
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-3 w-3/5" />
        </div>
      </Panel>
    );
  }

  if (phase === 'review' && report) {
    const unrec = report.columns.unrecognized;
    return (
      <div className="space-y-4">
        <Panel className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-fg">Review {report.filename}</h2>
              <p className="mt-0.5 text-sm text-fg2">{fmt(report.rowCount)} rows. Nothing is saved until you confirm.</p>
            </div>
            <Button variant="danger" onClick={cancelAll}>Cancel upload</Button>
          </div>

          <ul className="mt-3 divide-y divide-line" aria-label="Validation results">
            <Check state="ok" title="All required columns are present" />
            {unrec.length === 0 ? (
              <Check state="ok" title="No unrecognized columns" />
            ) : removeUnknown ? (
              <Check state="info" title={`${fmt(unrec.length)} unrecognized column${unrec.length === 1 ? '' : 's'} will be removed`}>
                <span className="font-mono text-xs">{unrec.join(', ')}</span>
              </Check>
            ) : (
              <Check state="warn" title="Unrecognized columns need a decision" action={<Button size="sm" onClick={() => setModal('unrecognized')}>Review</Button>}>
                <span className="font-mono text-xs">{unrec.join(', ')}</span>
              </Check>
            )}
            {report.blanks.cellCount === 0 ? (
              <Check state="ok" title="No blank fields" />
            ) : (
              <Check
                state={skipProblems ? 'info' : 'bad'}
                title={`${fmt(report.blanks.cellCount)} blank cell${report.blanks.cellCount === 1 ? '' : 's'} in ${fmt(report.blanks.rowCount)} row${report.blanks.rowCount === 1 ? '' : 's'}`}
                action={!skipProblems && <Button size="sm" onClick={() => setModal('editor')}>Fill in</Button>}
              >
                {report.blanks.byColumn.map((c) => `${c.label} (${fmt(c.count)})`).join(', ')}
                {skipProblems && ' - these rows will be skipped.'}
              </Check>
            )}
            {report.invalid.cellCount === 0 ? (
              <Check state="ok" title="All values have the right type and range" />
            ) : (
              <Check
                state={skipProblems ? 'info' : 'bad'}
                title={`${fmt(report.invalid.cellCount)} invalid value${report.invalid.cellCount === 1 ? '' : 's'} in ${fmt(report.invalid.rowCount)} row${report.invalid.rowCount === 1 ? '' : 's'}`}
                action={!skipProblems && <Button size="sm" onClick={() => setModal('editor')}>Fix</Button>}
              >
                {report.invalid.byColumn.map((c) => `${c.label}: ${c.reason.toLowerCase()} (${fmt(c.count)})`).join('; ')}
                {skipProblems && ' - these rows will be skipped.'}
              </Check>
            )}
            <Check state={report.duplicatesInFile > 0 ? 'info' : 'ok'} title={report.duplicatesInFile > 0 ? `${fmt(report.duplicatesInFile)} duplicate row${report.duplicatesInFile === 1 ? '' : 's'} inside the file` : 'No duplicate rows inside the file'}>
              {report.duplicatesInFile > 0 ? 'Rows with the same station and date are kept once (the first one).' : 'Each station and date appears once.'}
            </Check>
            <Check state="info" title={`${fmt(report.willInsert)} new record${report.willInsert === 1 ? '' : 's'}, ${fmt(report.willUpdate)} existing record${report.willUpdate === 1 ? '' : 's'} will be updated`}>
              A record is identified by station and date. Matching records in the database are replaced with the values from this file.
            </Check>
          </ul>

          {problemsLeft && (
            <p role="alert" className="mt-3 rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">
              {fmt(report.problemRowCount)} row{report.problemRowCount === 1 ? ' still has' : 's still have'} blank or invalid values. Fix them, or skip those rows, to continue.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">{error}</p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="primary" disabled={!canConfirm} onClick={confirm}>
              Confirm and save {writable > 0 ? `${fmt(writable)} record${writable === 1 ? '' : 's'}` : ''}
            </Button>
            {problemsLeft && (
              <>
                <Button onClick={() => setModal('editor')}>Fix in table</Button>
                <Button onClick={() => setSkipProblems(true)}>Skip rows with problems</Button>
              </>
            )}
            {skipProblems && report.problemRowCount > 0 && <Button variant="ghost" onClick={() => setSkipProblems(false)}>Undo skip</Button>}
          </div>
        </Panel>

        <Panel className="p-5">
          <h2 className="text-sm font-semibold text-fg">Preview</h2>
          <p className="mb-3 mt-0.5 text-xs text-fg2">The first 10 valid rows, as they will be stored.</p>
          <PreviewTable preview={report.preview} />
        </Panel>
        {modals}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Dropzone onFile={onFile} disabled={false} />
      {error && (
        <p role="alert" className="rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">{error}</p>
      )}
      {modals}
    </div>
  );
}

function plainName(column) {
  const g = COLUMN_GUIDE.find((c) => c.column === column);
  if (!g) return '';
  const unit = BY_ID[g.id]?.unit;
  return unit ? `${g.name} (${unit})` : g.name;
}

export function SchemaTable() {
  return (
    <div className="overflow-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="Columns the system expects, scrollable">
      <table className="w-full min-w-max text-left text-sm">
        <caption className="sr-only">Columns the system expects</caption>
        <thead className="bg-surface2 text-xs text-fg2">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Column</th>
            <th scope="col" className="px-3 py-2 font-medium">Type</th>
            <th scope="col" className="px-3 py-2 font-medium">Allowed values</th>
            <th scope="col" className="px-3 py-2 font-medium">What it is</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {FIELD_SPECS.map((s) => (
            <tr key={s.key}>
              <td className="px-3 py-1.5 font-mono text-xs text-fg">{s.column}</td>
              <td className="px-3 py-1.5 text-fg2">{s.type === 'date' ? 'Date (YYYY-MM-DD)' : s.type === 'number' ? 'Number' : 'Text'}</td>
              <td className="px-3 py-1.5 text-fg2">
                {s.type === 'number' ? (s.min != null && s.max != null ? `${s.min} to ${s.max}` : s.min != null ? `${s.min} or more` : 'Any number') : 'Not blank'}
              </td>
              <td className="min-w-[220px] px-3 py-1.5 text-fg2">{plainName(s.column)}</td>
            </tr>
          ))}
          <tr>
            <td className="px-3 py-1.5 font-mono text-xs text-fg">aqi_category</td>
            <td className="px-3 py-1.5 text-fg2">Text (optional)</td>
            <td className="px-3 py-1.5 text-fg2">Ignored; derived from AQI</td>
            <td className="min-w-[220px] px-3 py-1.5 text-fg2">AQI category (band name)</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
