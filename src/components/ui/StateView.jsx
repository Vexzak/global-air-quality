import React from 'react';
import Button from './Button.jsx';
import { IconAlert, IconInfo, IconRefresh } from './Icons.jsx';

export function Skeleton({ className = '', style }) {
  return <div className={`skeleton ${className}`} style={style} aria-hidden="true" />;
}

/** Placeholder shaped like a chart, so the layout does not jump when data arrives. */
export function LoadingBlock({ height = 260, label = 'Loading data' }) {
  return (
    <div role="status" aria-live="polite" aria-label={label} style={{ height }} className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-16" />
      </div>
      <div className="flex min-h-0 flex-1 items-end gap-2">
        {[55, 80, 45, 90, 65, 75, 40, 85, 60, 70].map((h, i) => (
          <Skeleton key={i} className="flex-1" style={{ height: `${h}%` }} />
        ))}
      </div>
      <span className="sr-only">{label}…</span>
    </div>
  );
}

export function EmptyBlock({ title = 'No data to show', message, action, height = 200 }) {
  return (
    <div style={{ minHeight: height }} className="flex flex-col items-center justify-center gap-2 px-4 py-6 text-center">
      <span className="rounded-full bg-surface2 p-2.5 text-fg2">
        <IconInfo size={20} />
      </span>
      <p className="text-sm font-semibold text-fg">{title}</p>
      {message && <p className="max-w-sm text-sm text-fg2">{message}</p>}
      {action}
    </div>
  );
}

export function ErrorBlock({ message, onRetry, height = 200 }) {
  return (
    <div role="alert" style={{ minHeight: height }} className="flex flex-col items-center justify-center gap-2 px-4 py-6 text-center">
      <span className="rounded-full bg-bad/10 p-2.5 text-bad">
        <IconAlert size={20} />
      </span>
      <p className="text-sm font-semibold text-fg">This view could not be loaded</p>
      <p className="max-w-sm text-sm text-fg2">{message || 'Something went wrong. Please try again.'}</p>
      {onRetry && (
        <Button size="sm" onClick={onRetry} icon={<IconRefresh size={14} />}>
          Retry
        </Button>
      )}
    </div>
  );
}

/** Full-page version used for the app-level loading / error / empty states. */
export function PageState({ kind, title, message, action }) {
  if (kind === 'loading') {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-6" role="status" aria-live="polite">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-72" />
        <span className="sr-only">Loading stored data…</span>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-xl p-6">
      <div className="rounded-xl border border-line bg-surface p-6 text-center shadow-card">
        {kind === 'error' ? <ErrorBlock message={message} onRetry={action} /> : <EmptyBlock title={title} message={message} action={action} />}
      </div>
    </div>
  );
}
