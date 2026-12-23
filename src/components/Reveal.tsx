import type { CSSProperties, ReactNode } from 'react';

/** Rises in when mounted; `i` staggers siblings (60 ms apart). Reduced motion turns it into a plain fade. */
export function Reveal({ i = 0, className = '', children }: { i?: number; className?: string; children: ReactNode }) {
  return <div className={`reveal ${className}`} style={{ '--i': i } as CSSProperties}>{children}</div>;
}
