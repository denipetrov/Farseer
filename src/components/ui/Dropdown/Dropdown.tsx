import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { cx } from '@/lib/ui/cx';
import styles from './Dropdown.module.css';

export interface DropdownOption<T> {
  value: T;
  label: string;
  /** Listed, greyed out and not selectable */
  disabled?: boolean;
  /** Consecutive options with the same group are listed under its name */
  group?: string;
}

/** The gap between the button and its list, in px */
const GAP = 6;

/**
 * The site's dropdown, in place of `<select>` (the user, 2026-12-18: every dropdown as the
 * language menu): the shared button showing the chosen option and a chevron, and under it a
 * list of shared buttons, the chosen one on the lit plate.
 *
 * The list opens in the top layer (a manual popover), so a widget's `overflow: hidden` can't
 * clip it; it is placed under the button (above, when there is no room below) through CSS
 * variables set on it, as the button light is.
 *
 * A listbox button: Enter, Space or the arrows open it; arrows, Home and End move (past
 * disabled options), typing jumps to an option by its first letters, Enter or Space chooses,
 * Escape or Tab closes, as does a click outside. `label` names it for screen readers (with
 * the chosen option), so a wrapping `<label>` only needs to show it.
 */
export function Dropdown<T extends string | number>({
  options,
  value,
  onChange,
  label,
  id,
  disabled = false,
  block = false,
  className,
}: {
  options: readonly DropdownOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Its name for screen readers and its hover title */
  label: string;
  id?: string;
  disabled?: boolean;
  /** As wide as its container, the label at the left and the chevron at the right (forms) */
  block?: boolean;
  /** The button's own size and spacing */
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const listId = useId();

  const current = options.findIndex((o) => o.value === value);
  const shown = options[current];
  const optionId = (i: number) => `${listId}-${i}`;

  /** The next option that can be chosen from `from`, in `dir` (wrapping); `from` if none */
  const next = (from: number, dir: 1 | -1) => {
    let i = from;
    for (let n = 0; n < options.length; n++) {
      i = (i + dir + options.length) % options.length;
      if (!options[i]!.disabled) return i;
    }
    return from;
  };

  const openList = () => {
    if (disabled) return;
    setActive(current >= 0 && !options[current]!.disabled ? current : next(-1, 1));
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  const choose = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    close();
    if (o.value !== value) onChange(o.value);
  };

  // A click outside closes it
  useEffect(() => {
    if (!open) return;
    const onDown = (e: globalThis.MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // Into the top layer, under the button; kept there while the page scrolls or resizes
  useLayoutEffect(() => {
    const list = listRef.current;
    const button = buttonRef.current;
    if (!open || !list || !button) return;
    if (typeof list.showPopover === 'function' && !list.matches(':popover-open')) {
      list.showPopover();
    }
    const place = () => {
      const b = button.getBoundingClientRect();
      const height = list.offsetHeight;
      const below = window.innerHeight - b.bottom - GAP;
      const top = below < height && b.top - GAP > below ? b.top - GAP - height : b.bottom + GAP;
      list.style.setProperty('--dropdown-top', `${Math.max(GAP, top)}px`);
      list.style.setProperty('--dropdown-left', `${b.left}px`);
      list.style.setProperty('--dropdown-width', `${b.width}px`);
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open]);

  // The keyboard's option stays in view
  useEffect(() => {
    if (open && active >= 0)
      document.getElementById(optionId(active))?.scrollIntoView?.({ block: 'nearest' });
    // optionId only depends on listId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  /** Typing jumps to the next option whose label starts with what was typed (within 0.7 s) */
  const typeAhead = (key: string) => {
    const now = Date.now();
    const buffer = now - typed.current.at < 700 ? typed.current.text + key : key;
    typed.current = { text: buffer, at: now };
    const query = buffer.toLocaleLowerCase();
    const from = open ? active : current;
    for (let n = 1; n <= options.length; n++) {
      const i = (from + (buffer.length > 1 ? n - 1 : n) + options.length) % options.length;
      const o = options[i]!;
      if (!o.disabled && o.label.toLocaleLowerCase().startsWith(query)) {
        if (open) setActive(i);
        else if (o.value !== value) onChange(o.value);
        return;
      }
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      typeAhead(e.key);
      return;
    }
    if (!open) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        e.preventDefault();
        setActive((a) => next(a, e.key === 'ArrowDown' ? 1 : -1));
        return;
      case 'Home':
      case 'End':
        e.preventDefault();
        setActive(e.key === 'Home' ? next(-1, 1) : next(options.length, -1));
        return;
      case 'Enter':
      case ' ':
        e.preventDefault();
        choose(active);
        return;
      case 'Escape':
        e.preventDefault();
        close();
        return;
      case 'Tab':
        setOpen(false);
        return;
    }
  };

  // Inside a <label> (the LFG fields), a click in the list would also click the button
  const keepFromLabel = (e: MouseEvent) => e.preventDefault();

  return (
    <div ref={wrapRef} className={styles.wrap} data-block={block || undefined}>
      <button
        ref={buttonRef}
        id={id}
        className={cx(styles.button, className)}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        aria-label={shown ? `${label}: ${shown.label}` : label}
        title={label}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
      >
        <span className={styles.value}>{shown?.label ?? '—'}</span>
        <span className={styles.chevron} aria-hidden />
      </button>

      {open && (
        <ul
          ref={listRef}
          className={styles.list}
          id={listId}
          role="listbox"
          aria-label={label}
          popover="manual"
          onClick={keepFromLabel}
        >
          {options.map((o, i) => [
            o.group && o.group !== options[i - 1]?.group && (
              <li key={`group-${i}`} className={styles.group} role="presentation">
                {o.group}
              </li>
            ),
            <li
              key={String(o.value)}
              className={styles.option}
              id={optionId(i)}
              role="option"
              aria-selected={i === current}
              aria-disabled={o.disabled || undefined}
              data-active={i === active || undefined}
              onMouseDown={(e) => e.preventDefault()}
              onMouseMove={() => !o.disabled && setActive(i)}
              onClick={(e) => {
                e.preventDefault();
                choose(i);
              }}
            >
              {o.label}
            </li>,
          ])}
        </ul>
      )}
    </div>
  );
}
