import type { ElementType } from 'react';
import { cn } from '@/lib/cn';

/** Logotipo "From The Stars" en Cinzel con filete de latón. */
export function Logo({ as: Tag = 'p', className }: { as?: ElementType; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center', className)}>
      <Tag className="font-display text-display text-laton-400 uppercase">From The Stars</Tag>
      <div aria-hidden="true" className="mt-2 flex items-center gap-2 text-laton-400">
        <span className="h-px w-14 bg-laton-400/70" />
        <span className="text-caption">✦</span>
        <span className="h-px w-14 bg-laton-400/70" />
      </div>
    </div>
  );
}
