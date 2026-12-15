import { cn } from '@/lib/cn';

/** Filete de luz estelar con una estrella de cuatro puntas al centro (decorativo). */
export function Ornamento({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('flex items-center justify-center gap-2', className)}>
      <span className="h-px w-16 bg-[linear-gradient(to_right,transparent,rgb(185_196_255/0.45))]" />
      <svg viewBox="0 0 20 20" width="12" height="12" className="text-estelar-300">
        <path
          d="M10 0 C10.9 6.6 13.4 9.1 20 10 C13.4 10.9 10.9 13.4 10 20 C9.1 13.4 6.6 10.9 0 10 C6.6 9.1 9.1 6.6 10 0 Z"
          fill="currentColor"
        />
      </svg>
      <span className="h-px w-16 bg-[linear-gradient(to_left,transparent,rgb(185_196_255/0.45))]" />
    </div>
  );
}
