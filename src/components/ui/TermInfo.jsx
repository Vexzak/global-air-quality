import React from 'react';
import { BY_ID } from '../../lib/glossary.js';
import InfoPopover from './InfoPopover.jsx';
import { TermBody } from './InfoBodies.jsx';

/**
 * Small ⓘ next to a confusing term: a plain-language definition with the unit, the
 * CSV column, a source and a link to the full Glossary entry. Renders nothing for
 * an id without a definition. `variant="pill"` shows a labelled button instead of
 * the bare icon.
 */
export default function TermInfo({ id, align = 'left', variant = 'icon', className = '' }) {
  const entry = BY_ID[id];
  if (!entry) return null;
  const name = entry.short || entry.term;
  return (
    <InfoPopover
      pages={[{ key: entry.id, title: entry.term, body: <TermBody entry={entry} /> }]}
      align={align}
      className={className}
      regionLabel={`Definition of ${name}`}
      trigger={{
        variant,
        text: 'Definition',
        ariaLabel: variant === 'pill' ? `Definition: what is ${name}?` : `What is ${name}? Show the definition`,
      }}
    />
  );
}

/** A labelled row of term chips, each with its own ⓘ (used where a popover would be clipped by a scrolling table). */
export function TermStrip({ label, ids, className = '' }) {
  const unique = [...new Set(ids)].filter((id) => BY_ID[id]);
  if (unique.length === 0) return null;
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-fg2 ${className}`}>
      <span className="font-medium text-fg">{label}</span>
      {unique.map((id, i) => (
        <span key={id} className="inline-flex items-center gap-0.5">
          {BY_ID[id].short || BY_ID[id].term}
          <TermInfo id={id} align={i > unique.length / 2 ? 'right' : 'left'} />
        </span>
      ))}
    </div>
  );
}
