import React from 'react';
import { Badge } from './ui/Controls.jsx';
import { IconAlert, IconCheck, IconInfo } from './ui/Icons.jsx';

const TONE = {
  good: { tone: 'good', label: 'Improving', icon: <IconCheck size={13} /> },
  bad: { tone: 'bad', label: 'Worsening', icon: <IconAlert size={13} /> },
  info: { tone: 'neutral', label: 'Insight', icon: <IconInfo size={13} /> },
};

/** Plain-language findings computed from the filtered data. Icon + label, never colour alone. */
export default function InsightList({ items }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => {
        const t = TONE[item.tone] || TONE.info;
        return (
          <li key={item.title} className="rounded-lg border border-line bg-surface2/50 p-3.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-fg">{item.title}</h3>
              <Badge tone={t.tone}>
                {t.icon}
                {t.label}
              </Badge>
            </div>
            <p className="text-sm text-fg2">{item.text}</p>
          </li>
        );
      })}
    </ul>
  );
}
