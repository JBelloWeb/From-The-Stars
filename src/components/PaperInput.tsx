import {
  forwardRef,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { WarningCircle } from '@phosphor-icons/react';
import { cn } from '@/lib/cn';

interface FieldShellProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
}

function FieldShell({ id, label, hint, error, children, className }: FieldShellProps) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label
        htmlFor={id}
        className="font-display text-caption tracking-[0.14em] text-sepia-700 uppercase"
      >
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-body-sm text-sepia-700">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="flex items-center gap-1 text-body-sm text-error-papel">
          <WarningCircle size={18} weight="regular" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

/** Campo sobre papel (Correcciones §16): sin cajas, renglón punteado de tinta que al enfocar se
 *  vuelve un trazo de lacre. */
const lineField =
  'w-full bg-transparent text-tinta-900 border-0 border-b border-dotted border-sepia-500 rounded-none px-0 py-2 ' +
  'placeholder:text-sepia-500 placeholder:italic ' +
  'focus:outline-none focus-visible:outline-none focus:border-solid focus:border-b-2 focus:border-lacre-600 focus:pb-[7px] ' +
  'aria-invalid:border-solid aria-invalid:border-error-papel transition-colors duration-(--dur-s) ease-standard';

const describedBy = (id: string, hint: unknown, error: unknown) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined;

export interface PaperInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  id?: string;
  fieldClassName?: string;
}

/** Input sobre papel: línea base sepia, label visible arriba, error asociado. */
export const PaperInput = forwardRef<HTMLInputElement, PaperInputProps>(function PaperInput(
  { label, hint, error, id: idProp, className, fieldClassName, ...rest },
  ref,
) {
  const autoId = useId();
  const id = idProp ?? autoId;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={className}>
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(lineField, 'min-h-11 text-body', fieldClassName)}
        {...rest}
      />
    </FieldShell>
  );
});

export type PaperTextareaTone = 'body' | 'quote' | 'letter';

export interface PaperTextareaProps extends Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  'id'
> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  id?: string;
  /** body = UI, quote = EB Garamond (citas), letter = manuscrita (carta). */
  tone?: PaperTextareaTone;
  /** Altura máxima antes de scroll interno (por defecto 60 % del viewport). */
  maxHeightVh?: number;
}

const toneClass: Record<PaperTextareaTone, string> = {
  body: 'font-ui text-body',
  quote: 'font-quote text-q-body',
  letter: 'font-hand text-h-letter',
};

/** Textarea sobre papel que crece con el contenido hasta 60 vh. */
export const PaperTextarea = forwardRef<HTMLTextAreaElement, PaperTextareaProps>(
  function PaperTextarea(
    {
      label,
      hint,
      error,
      id: idProp,
      className,
      tone = 'body',
      maxHeightVh = 60,
      onInput,
      rows = 3,
      ...rest
    },
    forwardedRef,
  ) {
    const autoId = useId();
    const id = idProp ?? autoId;
    const innerRef = useRef<HTMLTextAreaElement | null>(null);

    const setRefs = useCallback(
      (node: HTMLTextAreaElement | null) => {
        innerRef.current = node;
        if (typeof forwardedRef === 'function') forwardedRef(node);
        else if (forwardedRef) forwardedRef.current = node;
      },
      [forwardedRef],
    );

    const grow = useCallback(() => {
      const el = innerRef.current;
      if (!el) return;
      el.style.height = 'auto';
      const max = (window.innerHeight * maxHeightVh) / 100;
      el.style.height = `${Math.min(el.scrollHeight, max)}px`;
      el.style.overflowY = el.scrollHeight > max ? 'auto' : 'hidden';
    }, [maxHeightVh]);

    useLayoutEffect(grow, [grow, rest.value]);

    return (
      <FieldShell id={id} label={label} hint={hint} error={error} className={className}>
        <textarea
          ref={setRefs}
          id={id}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          onInput={(e) => {
            grow();
            onInput?.(e);
          }}
          className={cn(lineField, 'resize-none', toneClass[tone])}
          {...rest}
        />
      </FieldShell>
    );
  },
);
