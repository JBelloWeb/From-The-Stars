import { CheckCircle, Info, WarningCircle } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/cn';
import { useToastStore, type ToastTone } from '@/stores/toast';

const toneStyles: Record<ToastTone, { border: string; icon: string }> = {
  info: { border: 'border-l-laton-400', icon: 'text-laton-400' },
  success: { border: 'border-l-exito-noche', icon: 'text-exito-noche' },
  error: { border: 'border-l-error-noche', icon: 'text-error-noche' },
};

const icons = { info: Info, success: CheckCircle, error: WarningCircle } as const;

/**
 * Toasts sobre la noche, anunciados con `aria-live="polite"`. Interfaz limpia (Correcciones §3):
 * solo se ven los errores y los que ofrecen una acción; las confirmaciones (guardado, borrado) se
 * anuncian al lector de pantalla pero no se muestran, porque el cambio ya se ve en la pantalla.
 */
export const esVisible = (t: { tone: ToastTone; action?: unknown }) =>
  t.tone === 'error' || t.action !== undefined;

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  const reduce = useReducedMotion();

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+16px)] z-40 flex flex-col items-center gap-2 px-4"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const IconCmp = icons[t.tone];
          return (
            <motion.div
              key={t.id}
              role={t.tone === 'error' ? 'alert' : 'status'}
              layout={!reduce}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
              className={cn(
                'pointer-events-auto flex w-full max-w-content items-center gap-3 rounded-field border-l-[3px] bg-noche-800 px-4 py-3 text-body-sm text-marfil-100 shadow-surface',
                toneStyles[t.tone].border,
                !esVisible(t) && 'sr-only',
              )}
            >
              <IconCmp size={20} aria-hidden="true" className={toneStyles[t.tone].icon} />
              <span className="flex-1">{t.message}</span>
              {t.action && (
                <button
                  type="button"
                  className="min-h-11 px-2 text-label text-laton-400"
                  onClick={() => {
                    t.action?.onAction();
                    dismiss(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
