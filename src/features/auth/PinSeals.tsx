import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/cn';
import { WaxSeal } from '@/components/icons/WaxSeal';

/** 6 sellos que se llenan de lacre con cada dígito (decorativos: el estado se anuncia aparte). */
export function PinSeals({
  length,
  filled,
  focused,
}: {
  length: number;
  filled: number;
  focused?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex justify-center gap-2.5 rounded-field py-2 transition-shadow duration-(--dur-s)',
        focused && 'shadow-[0_0_0_2px_var(--color-estelar-600)]',
      )}
    >
      {Array.from({ length }, (_, i) => (
        <span
          key={i}
          className="relative grid size-9 place-items-center rounded-full border border-dashed border-sepia-500"
        >
          <AnimatePresence>
            {i < filled && (
              <motion.span
                className="absolute -inset-0.5"
                initial={reduce ? { opacity: 0 } : { scale: 1.3, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0.1 : 0.24, ease: [0.05, 0.7, 0.1, 1] }}
              >
                <WaxSeal size={40} className="h-full w-full" />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      ))}
    </div>
  );
}
