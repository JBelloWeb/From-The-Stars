/** Estrella de cuatro puntas (la del monograma). Decorativa. */
export function Destello({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path
        d="M10 0 C10.9 6.6 13.4 9.1 20 10 C13.4 10.9 10.9 13.4 10 20 C9.1 13.4 6.6 10.9 0 10 C6.6 9.1 9.1 6.6 10 0 Z"
        fill="currentColor"
      />
    </svg>
  );
}
