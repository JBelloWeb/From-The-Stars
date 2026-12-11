import { useId, type SVGProps } from 'react';

/** Sello de lacre: borde irregular con gotas y estrella de 8 puntas en bajorrelieve. */
export function WaxSeal({ size = 56, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  const id = useId();
  const grad = `${id}-wax`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <defs>
        <radialGradient id={grad} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="var(--color-lacre-600)" />
          <stop offset="100%" stopColor="var(--color-lacre-800)" />
        </radialGradient>
      </defs>
      <path
        fill={`url(#${grad})`}
        d="M28 2.5c3 0 4.2 2.3 6.9 2.9 2.8.6 5-.9 7.3.7 2.2 1.6 1.7 4.3 3.5 6.4 1.8 2.2 4.5 2.3 5.4 5 .9 2.6-1 4.5-.9 7.3.1 2.9 2.4 4.4 1.8 7.2-.6 2.7-3.3 3.1-4.6 5.5-1.4 2.5-.6 5.1-2.7 7-2.1 1.8-4.6.6-7.2 1.6-2.6 1-3.4 3.6-6.2 3.8-2.9.2-4-2.3-6.7-2.9-2.8-.6-5 .9-7.3-.7-2.3-1.6-1.7-4.3-3.5-6.4-1.8-2.2-4.5-2.3-5.4-5-.9-2.6 1-4.5.9-7.3-.1-2.9-2.4-4.4-1.8-7.2.6-2.7 3.3-3.1 4.6-5.5 1.4-2.5.6-5.1 2.7-7 2.1-1.8 4.6-.6 7.2-1.6C24.6 5.3 25.2 2.5 28 2.5Z"
      />
      <circle cx="28" cy="28" r="15" fill="none" stroke="rgb(0 0 0 / 0.28)" strokeWidth="1.5" />
      <circle
        cx="28"
        cy="28"
        r="15"
        fill="none"
        stroke="rgb(255 255 255 / 0.12)"
        strokeWidth="0.75"
        transform="translate(-0.6 -0.6)"
      />
      <g transform="translate(16 16)">
        <path
          d="M12 2 L13.9 7.4 L19.1 4.9 L16.6 10.1 L22 12 L16.6 13.9 L19.1 19.1 L13.9 16.6 L12 22 L10.1 16.6 L4.9 19.1 L7.4 13.9 L2 12 L7.4 10.1 L4.9 4.9 L10.1 7.4 Z"
          fill="rgb(0 0 0 / 0.22)"
          transform="translate(0.6 0.6)"
        />
        <path
          d="M12 2 L13.9 7.4 L19.1 4.9 L16.6 10.1 L22 12 L16.6 13.9 L19.1 19.1 L13.9 16.6 L12 22 L10.1 16.6 L4.9 19.1 L7.4 13.9 L2 12 L7.4 10.1 L4.9 4.9 L10.1 7.4 Z"
          fill="rgb(255 255 255 / 0.1)"
          stroke="rgb(255 255 255 / 0.16)"
          strokeWidth="0.6"
        />
      </g>
    </svg>
  );
}
