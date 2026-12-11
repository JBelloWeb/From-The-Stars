import type { SVGProps } from 'react';

/** Estrella de 8 puntas (motivo propio), rejilla 24 px. */
export function StarEight({
  size = 24,
  filled = false,
  ...props
}: SVGProps<SVGSVGElement> & { size?: number; filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d="M12 2 L13.9 7.4 L19.1 4.9 L16.6 10.1 L22 12 L16.6 13.9 L19.1 19.1 L13.9 16.6 L12 22 L10.1 16.6 L4.9 19.1 L7.4 13.9 L2 12 L7.4 10.1 L4.9 4.9 L10.1 7.4 Z" />
    </svg>
  );
}
