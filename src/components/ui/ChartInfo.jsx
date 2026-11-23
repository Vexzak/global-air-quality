import React from 'react';
import { BY_ID } from '../../lib/glossary.js';
import { RATIONALE } from '../../lib/chartRationale.js';
import InfoPopover from './InfoPopover.jsx';
import { TermBody, WhyBody } from './InfoBodies.jsx';

export { SourceLink } from './InfoBodies.jsx';

/**
 * One tooltip per chart. Without `terms` it is the single-page "Why this chart?".
 * With `terms` (glossary ids) the pages are: the definition(s) first, then
 * "Why this chart?" with its study or article, so a chart never has two separate
 * tooltips.
 */
export default function ChartInfo({ id, terms = [], align = 'right', className = '' }) {
  const why = RATIONALE[id];
  if (!why) return null;
  const definitions = terms.map((t) => BY_ID[t]).filter(Boolean);

  const pages = [
    ...definitions.map((entry) => ({ key: `term-${entry.id}`, title: entry.term, body: <TermBody entry={entry} /> })),
    { key: 'why', title: `Why a ${why.title.toLowerCase()}?`, body: <WhyBody entry={why} /> },
  ];

  const merged = definitions.length > 0;
  const names = definitions.map((d) => d.short || d.term).join(' and ');
  return (
    <InfoPopover
      pages={pages}
      align={align}
      className={className}
      regionLabel={merged ? `About this chart: ${names}, and why a ${why.title.toLowerCase()}` : `Why a ${why.title.toLowerCase()}`}
      trigger={{
        variant: 'pill',
        text: merged ? 'About this chart' : 'Why this chart?',
        ariaLabel: merged
          ? `About this chart: what ${names} means, and why a ${why.title.toLowerCase()}. Definition, explanation and source`
          : `Why this chart? ${why.title}: explanation and source`,
      }}
    />
  );
}
