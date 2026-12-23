import { useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface SegOption<T extends string> { value: T; label: ReactNode; icon?: ReactNode }

interface Props<T extends string> {
  options: SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
  /** `tabs` is the larger, blurred bar; `seg` the inline control. */
  variant?: 'seg' | 'tabs';
  className?: string;
}

/**
 * Segmented control whose active pill is a clipped copy of the whole list, so the pill slides and the
 * text colour crossfades exactly with it (clip-path animates on the compositor).
 */
export function Segmented<T extends string>({ options, value, onChange, ariaLabel, variant = 'seg', className = '' }: Props<T>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef(new Map<T, HTMLButtonElement>());
  const [clip, setClip] = useState('inset(0 100% 0 0 round 999px)');

  const measure = useCallback(() => {
    const root = rootRef.current, btn = btnRefs.current.get(value);
    if (!root || !btn) return;
    const left = btn.offsetLeft, right = root.clientWidth - (btn.offsetLeft + btn.offsetWidth);
    setClip(`inset(0 ${Math.max(0, right)}px 0 ${Math.max(0, left)}px round 999px)`);
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const root = rootRef.current;
    if (!root) return;
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  }, [measure, options.length]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const n = options.length;
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % n;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + n) % n;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = n - 1;
    if (next < 0) return;
    e.preventDefault();
    onChange(options[next].value);
    btnRefs.current.get(options[next].value)?.focus();
  };

  const tabs = variant === 'tabs';
  return (
    <div className={`seg ${variant} ${className}`} ref={rootRef} role={tabs ? 'tablist' : 'radiogroup'} aria-label={ariaLabel}>
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role={tabs ? 'tab' : 'radio'}
            className={`seg-btn ${active ? 'is-active' : ''}`}
            aria-selected={tabs ? active : undefined}
            aria-checked={tabs ? undefined : active}
            tabIndex={active ? 0 : -1}
            ref={(el) => { if (el) btnRefs.current.set(o.value, el); else btnRefs.current.delete(o.value); }}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {o.icon}{o.label}
          </button>
        );
      })}
      <div className="seg-overlay" aria-hidden="true" style={{ clipPath: clip }}>
        {options.map((o) => <span key={o.value} className="seg-btn">{o.icon}{o.label}</span>)}
      </div>
    </div>
  );
}
