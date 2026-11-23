import React from 'react';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { IconMonitor, IconMoon, IconSun } from '../ui/Icons.jsx';

const OPTIONS = [
  { value: 'light', label: 'Light', icon: <IconSun size={16} /> },
  { value: 'system', label: 'System', icon: <IconMonitor size={16} /> },
  { value: 'dark', label: 'Dark', icon: <IconMoon size={16} /> },
];

/** Light / system / dark switch; the choice is remembered in this browser. */
export default function ThemeToggle() {
  const { preference, setPreference } = useTheme();
  return (
    <div role="radiogroup" aria-label="Colour theme" className="inline-flex rounded-lg border border-strong bg-surface p-0.5">
      {OPTIONS.map((o) => {
        const active = preference === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${o.label} theme`}
            title={`${o.label} theme`}
            onClick={() => setPreference(o.value)}
            className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
              active ? 'bg-accent text-on-accent' : 'text-fg2 hover:bg-surface2 hover:text-fg'
            }`}
          >
            {o.icon}
          </button>
        );
      })}
    </div>
  );
}
