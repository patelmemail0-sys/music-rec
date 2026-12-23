import type { ReactNode, SVGProps } from 'react';

export type IconName =
  | 'play' | 'pause' | 'stop' | 'record' | 'mic' | 'upload' | 'search' | 'arrowRight' | 'chevronDown'
  | 'reset' | 'plus' | 'minus' | 'close' | 'note' | 'swap' | 'check' | 'waveform';

/* Thin 1.5px strokes on a 24px grid; the transport glyphs are filled so they read at 16px. */
const PATHS: Record<IconName, ReactNode> = {
  play: <path d="M8 5.8v12.4a.6.6 0 0 0 .9.5l10-6.2a.6.6 0 0 0 0-1L8.9 5.3a.6.6 0 0 0-.9.5Z" fill="currentColor" stroke="none" />,
  pause: <><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" /></>,
  stop: <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none" />,
  record: <circle cx="12" cy="12" r="6" fill="currentColor" stroke="none" />,
  mic: <><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5M9 20.5h6" /></>,
  upload: <path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M5 16.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-1.5" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  arrowRight: <path d="M4.5 12h15M13.5 6l6 6-6 6" />,
  chevronDown: <path d="m6 9.5 6 6 6-6" />,
  reset: <><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" /><path d="M4.5 4.5v4h4" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  note: <><path d="M9 18.5V6.2l9-2.2V16" /><circle cx="6.5" cy="18.5" r="2.5" /><circle cx="15.5" cy="16" r="2.5" /></>,
  swap: <path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  waveform: <path d="M3.5 12H5M8 8v8M12 4.5v15M16 9v6M20 7v10" />,
};

export function Icon({ name, size = 16, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>
      {PATHS[name]}
    </svg>
  );
}
