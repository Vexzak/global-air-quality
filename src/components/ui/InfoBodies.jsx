import React from 'react';
import { useFilters } from '../../state/FilterContext.jsx';

export function IconExternal() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </svg>
  );
}

/** A source link that opens in a new tab and says so to screen readers. */
export function SourceLink({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="break-words font-medium text-link underline underline-offset-2 hover:text-fg">
      {children}
      <span className="ml-1 inline-block align-[-1px]">
        <IconExternal />
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** Body of a glossary definition page (title is rendered by the popover). */
export function TermBody({ entry }) {
  const { query } = useFilters() || { query: '' };
  const glossaryHref = `#/glossary?${query ? `${query}&` : ''}term=${encodeURIComponent(entry.id)}`;
  return (
    <div className="text-xs">
      <p className="mt-1.5 leading-relaxed text-fg">{entry.plain}</p>
      {entry.detail && <p className="mt-1.5 leading-relaxed text-fg2">{entry.detail}</p>}
      {(entry.unit || entry.columns) && (
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-fg2">
          {entry.unit && (
            <span>
              <span className="font-semibold text-fg">Unit: </span>
              {entry.unit}
            </span>
          )}
          {entry.columns && (
            <span>
              <span className="font-semibold text-fg">CSV column: </span>
              <span className="font-mono">{entry.columns.join(', ')}</span>
            </span>
          )}
        </p>
      )}
      <div className="mt-2.5 space-y-1.5 border-t border-line pt-2.5">
        {(entry.sources || []).map((s) => (
          <p key={s.url}>
            <span className="text-fg2">Source: </span>
            <SourceLink href={s.url}>{s.citation}</SourceLink>
          </p>
        ))}
        <a href={glossaryHref} className="inline-block font-medium text-link underline underline-offset-2 hover:text-fg">
          Open in the Glossary
        </a>
      </div>
    </div>
  );
}

/** Body of a "why this chart" page: the reason, what the source says, and the link. */
export function WhyBody({ entry }) {
  return (
    <div className="text-xs">
      <p className="mt-1.5 leading-relaxed text-fg2">{entry.reason}</p>
      <p className="mt-2 leading-relaxed text-fg2">
        <span className="font-semibold text-fg">What the source says: </span>
        {entry.evidence}
      </p>
      <ul className="mt-2.5 space-y-2 border-t border-line pt-2.5">
        {entry.sources.map((s) => (
          <li key={s.url}>
            <span className="text-fg2">{s.kind}: </span>
            <SourceLink href={s.url}>{s.citation}</SourceLink>
            {s.note && <span className="mt-0.5 block text-fg2">{s.note}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
