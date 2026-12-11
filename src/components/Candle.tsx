import { cn } from '@/lib/cn';

/** Vela en palmatoria de latón (decorativa). La llama oscila; estática con reduced motion. */
export function Candle({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 64"
      width="40"
      height="64"
      aria-hidden="true"
      focusable="false"
      className={cn('pointer-events-none', className)}
    >
      <g
        className="origin-[20px_22px] motion-safe:animate-flame"
        style={{ transformBox: 'view-box' }}
      >
        <path
          d="M20 8c3 5 5 8 5 11a5 5 0 0 1-10 0c0-3 2-6 5-11Z"
          fill="var(--color-vela-400)"
          opacity="0.9"
        />
        <path
          d="M20 13c1.6 3 2.6 4.6 2.6 6.4a2.6 2.6 0 0 1-5.2 0c0-1.8 1-3.4 2.6-6.4Z"
          fill="var(--color-laton-300)"
        />
      </g>
      <rect x="15" y="24" width="10" height="26" rx="1.5" fill="var(--color-papel-200)" />
      <path d="M20 24v-2" stroke="var(--color-tinta-900)" strokeWidth="1" />
      <path
        d="M6 52h28c0 4-6 7-14 7S6 56 6 52Z"
        fill="none"
        stroke="var(--color-laton-400)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M34 54c3 0 4 2 2 4"
        fill="none"
        stroke="var(--color-laton-400)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
