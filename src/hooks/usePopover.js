import { useCallback, useEffect, useId, useRef, useState } from 'react';

/**
 * Behaviour shared by the small explanation popovers (chart rationale, term
 * definitions): opens on hover or keyboard focus, stays open while the pointer is
 * over it (so links can be clicked), pins on click, closes on Esc or an outside click.
 */
export function usePopover() {
  const panelId = useId();
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const timer = useRef(null);
  const skipFocus = useRef(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hover || focus || pinned;

  const enter = useCallback(() => {
    clearTimeout(timer.current);
    setHover(true);
  }, []);
  const leave = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHover(false), 180);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return undefined;
    const closeAll = () => {
      setHover(false);
      setFocus(false);
      setPinned(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        closeAll();
        // Return focus to the trigger without that focus reopening the popover.
        skipFocus.current = true;
        buttonRef.current?.focus();
        skipFocus.current = false;
      }
    };
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) closeAll();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  const wrapProps = {
    ref: wrapRef,
    onMouseEnter: enter,
    onMouseLeave: leave,
    onFocus: (e) => !skipFocus.current && e.target.matches?.(':focus-visible') && setFocus(true),
    onBlur: (e) => {
      if (!wrapRef.current?.contains(e.relatedTarget)) setFocus(false);
    },
  };

  // `pin` keeps the popover open after the user interacts with it (for example to
  // change page), even if the panel resizes and the pointer is no longer over it.
  return { open, panelId, buttonRef, wrapProps, toggle: () => setPinned((v) => !v), pin: () => setPinned(true) };
}
