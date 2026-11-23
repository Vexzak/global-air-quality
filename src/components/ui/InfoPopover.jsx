import React, { useEffect, useRef, useState } from 'react';
import { usePopover } from '../../hooks/usePopover.js';
import { IconChevronLeft, IconChevronRight, IconInfo } from './Icons.jsx';

/**
 * One tooltip with one or more pages. With several pages a footer shows
 * "Previous page" (bottom left), "Page 1 of 2" (centre) and "Next page"
 * (bottom right).
 *
 * pages:    [{ key, title, body }]
 * trigger:  { variant: 'icon' | 'pill', text, ariaLabel }
 */
export default function InfoPopover({ pages, trigger, regionLabel, align = 'right', className = '' }) {
  const { open, panelId, buttonRef, wrapProps, toggle, pin } = usePopover();
  const [page, setPage] = useState(0);
  const titleRef = useRef(null);
  const firstRender = useRef(true);
  const last = pages.length - 1;
  const current = pages[Math.min(page, last)];

  // Always reopen on the first page.
  useEffect(() => {
    if (!open) setPage(0);
  }, [open]);

  // After changing page, move focus to the new page's title so keyboard and
  // screen-reader users land on the new content (the clicked button may be gone).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (open) titleRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const pill = trigger.variant === 'pill';

  return (
    <span {...wrapProps} className={`relative inline-flex align-middle ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={trigger.ariaLabel}
        onClick={toggle}
        className={
          pill
            ? `inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors hover:bg-surface2 hover:text-fg ${open ? 'bg-surface2 text-fg' : 'text-fg2'}`
            : `inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors hover:bg-surface2 hover:text-fg ${open ? 'bg-surface2 text-fg' : 'text-fg2'}`
        }
      >
        <IconInfo size={pill ? 15 : 14} />
        {pill && (
          <span className="hidden sm:inline" aria-hidden="true">
            {trigger.text}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="region"
          aria-label={regionLabel}
          className={`absolute top-full z-50 mt-1.5 w-[min(21rem,calc(100vw-3rem))] rounded-lg border border-line bg-surface p-3.5 text-left text-xs font-normal normal-case tracking-normal shadow-pop ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          <div aria-live="polite">
            <p ref={titleRef} tabIndex={-1} className="text-sm font-semibold text-fg focus:outline-none">
              {current.title}
            </p>
            {current.body}
          </div>

          {pages.length > 1 && (
            <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-line pt-2.5">
              <div>
                {page > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      pin();
                      setPage(page - 1);
                    }}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-strong bg-surface px-2 text-xs font-medium text-fg hover:bg-surface2"
                  >
                    <IconChevronLeft size={14} />
                    Previous page
                  </button>
                )}
              </div>
              <span className="tabular text-xs text-fg2">
                Page {page + 1} of {pages.length}
              </span>
              <div className="flex justify-end">
                {page < last && (
                  <button
                    type="button"
                    onClick={() => {
                      pin();
                      setPage(page + 1);
                    }}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-accent px-2.5 text-xs font-medium text-on-accent hover:bg-accent-hover"
                  >
                    Next page
                    <IconChevronRight size={14} />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </span>
  );
}
