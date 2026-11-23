import React, { useId, useRef } from 'react';

/** Native select with a visible label (works with keyboards and screen readers). */
export function Select({ label, value, onChange, options, className = '', hideLabel = false, disabled = false, info, ...rest }) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <div className="flex items-center gap-0.5">
        <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-xs font-medium text-fg2'}>
          {label}
        </label>
        {info}
      </div>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[36px] rounded-lg border border-strong bg-surface px-2.5 text-sm text-fg disabled:opacity-50"
        {...rest}
      >
        {options.map((o) =>
          o.options ? (
            <optgroup key={o.label} label={o.label}>
              {o.options.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </optgroup>
          ) : (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ),
        )}
      </select>
    </div>
  );
}

export function TextInput({ label, value, onChange, type = 'text', hideLabel = false, className = '', ...rest }) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-xs font-medium text-fg2'}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[36px] rounded-lg border border-strong bg-surface px-2.5 text-sm text-fg placeholder:text-fg3"
        {...rest}
      />
    </div>
  );
}

/** Radio-style button group for a small set of mutually exclusive options. */
export function Segmented({ label, value, onChange, options, className = '' }) {
  const refs = useRef([]);
  const onKeyDown = (event, index) => {
    const dir = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!dir) return;
    event.preventDefault();
    const next = (index + dir + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={`inline-flex rounded-lg border border-strong bg-surface p-0.5 ${className}`}>
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`min-h-[30px] rounded-md px-2.5 text-xs font-medium transition-colors ${
              active ? 'bg-accent text-on-accent' : 'text-fg2 hover:bg-surface2 hover:text-fg'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Accessible tab list; the panel is rendered by the caller with role="tabpanel". */
export function Tabs({ label, items, value, onChange, idPrefix = 'tab' }) {
  const refs = useRef([]);
  const onKeyDown = (event, index) => {
    let next = null;
    if (event.key === 'ArrowRight') next = (index + 1) % items.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    if (next == null) return;
    event.preventDefault();
    onChange(items[next].id);
    refs.current[next]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line">
      {items.map((item, i) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`${idPrefix}-${item.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${idPrefix}-panel-${item.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`-mb-px whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors ${
              active ? 'border-accent text-fg' : 'border-transparent text-fg2 hover:text-fg'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function Badge({ children, tone = 'neutral', className = '' }) {
  const tones = {
    neutral: 'bg-surface2 text-fg2',
    good: 'bg-good/15 text-good',
    bad: 'bg-bad/15 text-bad',
    warn: 'bg-warn/15 text-warn',
    accent: 'bg-accent/15 text-accent',
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}>{children}</span>;
}
