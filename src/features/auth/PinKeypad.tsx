import { Backspace, Check } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface PinKeypadProps {
  onDigit: (d: string) => void;
  onDelete: () => void;
  onSubmit: () => void;
  disabled?: boolean;
  canSubmit?: boolean;
}

function Key({
  children,
  label,
  onPress,
  disabled,
  className,
}: {
  children: ReactNode;
  label?: string;
  onPress: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onPress();
      }}
      className={cn(
        'grid size-(--keypad-key) place-items-center justify-self-center rounded-full',
        'font-quote text-[1.625rem] leading-none text-tinta-900',
        'transition-[transform,background-color] duration-(--dur-xs) ease-standard',
        'hover:bg-papel-200 active:scale-[0.94] active:bg-papel-200',
        'aria-disabled:opacity-40 aria-disabled:active:scale-100',
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Teclado numérico propio: teclas de 56 px en EB Garamond. */
export function PinKeypad({ onDigit, onDelete, onSubmit, disabled, canSubmit }: PinKeypadProps) {
  return (
    <div className="grid grid-cols-3 gap-x-4 gap-y-2" role="group" aria-label="Teclado del PIN">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <Key key={d} onPress={() => onDigit(d)} disabled={disabled}>
          {d}
        </Key>
      ))}
      <Key label="Borrar" onPress={onDelete} disabled={disabled} className="text-tinta-700">
        <Backspace size={26} weight="light" aria-hidden="true" />
      </Key>
      <Key onPress={() => onDigit('0')} disabled={disabled}>
        0
      </Key>
      <Key
        label="Entrar"
        onPress={onSubmit}
        disabled={disabled || !canSubmit}
        className="text-laton-600"
      >
        <Check size={26} weight="regular" aria-hidden="true" />
      </Key>
    </div>
  );
}
