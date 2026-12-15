import { CaretDown, Plus, WarningCircle } from '@phosphor-icons/react';
import { useId, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface ComboboxOption {
  id: string;
  label: string;
  /** Texto secundario (autor, saga…). */
  hint?: string;
}

export interface ComboboxProps {
  label: ReactNode;
  /** Texto de la opción elegida (se muestra cuando la lista está cerrada). */
  selectedLabel: string | null;
  /** Opciones ya filtradas por `query` (el filtrado puede ser remoto). */
  options: ComboboxOption[];
  query: string;
  onQueryChange: (query: string) => void;
  onSelect: (option: ComboboxOption) => void;
  /** Si se pasa, aparece la opción "crear" con lo escrito (alta inline). */
  onCreate?: (query: string) => void;
  createLabel?: (query: string) => string;
  placeholder?: string;
  hint?: ReactNode;
  error?: ReactNode;
  loading?: boolean;
  emptyText?: string;
  required?: boolean;
  onBlur?: () => void;
  id?: string;
}

const CREAR = '__crear__';

/**
 * Combobox sobre papel (patrón ARIA 1.2 con lista emergente): escribe para filtrar, flechas para
 * moverse, Enter elige, Esc cierra. Opción opcional para crear lo escrito.
 */
export function Combobox({
  label,
  selectedLabel,
  options,
  query,
  onQueryChange,
  onSelect,
  onCreate,
  createLabel = (q) => `Crear «${q}»`,
  placeholder,
  hint,
  error,
  loading = false,
  emptyText = 'Nada por acá.',
  required,
  onBlur,
  id: idProp,
}: ComboboxProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const listId = `${id}-lista`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const q = query.trim();
  const exacta = options.some((o) => o.label.toLowerCase() === q.toLowerCase());
  const items: ComboboxOption[] = [
    ...options,
    ...(onCreate && q && !exacta ? [{ id: CREAR, label: createLabel(q) }] : []),
  ];
  const activeIndex = Math.min(active, Math.max(items.length - 1, 0));
  const activeItem = open ? items[activeIndex] : undefined;

  const elegir = (item: ComboboxOption) => {
    setOpen(false);
    if (item.id === CREAR) onCreate?.(q);
    else onSelect(item);
  };

  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className="relative flex flex-col gap-1">
      <label
        htmlFor={id}
        className="font-display text-caption tracking-[0.14em] text-sepia-700 uppercase"
      >
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={activeItem ? `${id}-op-${activeIndex}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          aria-required={required || undefined}
          placeholder={placeholder}
          value={open ? query : (selectedLabel ?? '')}
          onFocus={(e) => {
            onQueryChange(selectedLabel ?? '');
            setActive(0);
            setOpen(true);
            e.currentTarget.select();
          }}
          onChange={(e) => {
            onQueryChange(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onBlur={() => {
            setOpen(false);
            onBlur?.();
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              if (!open) setOpen(true);
              else setActive((i) => Math.min(i + 1, items.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (e.key === 'Enter') {
              if (open && activeItem) {
                e.preventDefault();
                elegir(activeItem);
              }
            } else if (e.key === 'Escape') {
              if (open) {
                e.preventDefault();
                e.stopPropagation();
                setOpen(false);
              }
            }
          }}
          className={cn(
            'min-h-11 w-full rounded-none border-0 border-b border-dotted border-sepia-500 bg-transparent py-2 pr-8 pl-0',
            'text-body text-tinta-900 placeholder:text-sepia-500 placeholder:italic',
            'focus:border-b-2 focus:border-solid focus:border-lacre-600 focus:pb-[7px] focus:outline-none focus-visible:outline-none',
            'aria-invalid:border-solid aria-invalid:border-error-papel',
          )}
        />
        <CaretDown
          size={18}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-1 -translate-y-1/2 text-sepia-700"
        />
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="text-body-sm text-sepia-700">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="flex items-center gap-1 text-body-sm text-error-papel">
          <WarningCircle size={18} aria-hidden="true" />
          {error}
        </p>
      )}
      <ul
        id={listId}
        role="listbox"
        aria-label={typeof label === 'string' ? label : undefined}
        hidden={!open}
        className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-field bg-papel-50 py-1 shadow-paper-lift"
      >
        {items.map((item, i) => (
          <li
            key={item.id}
            id={`${id}-op-${i}`}
            role="option"
            aria-selected={i === activeIndex}
            // mousedown: elige antes de que el blur cierre la lista.
            onMouseDown={(e) => {
              e.preventDefault();
              elegir(item);
            }}
            onMouseEnter={() => setActive(i)}
            className={cn(
              'flex min-h-11 cursor-pointer flex-col justify-center px-3 py-2 text-body-sm text-tinta-900',
              i === activeIndex && 'bg-papel-200',
              item.id === CREAR && 'flex-row items-center justify-start gap-2 text-laton-600',
            )}
          >
            {item.id === CREAR && <Plus size={16} aria-hidden="true" />}
            <span>{item.label}</span>
            {item.hint && <span className="text-caption text-sepia-700">{item.hint}</span>}
          </li>
        ))}
        {items.length === 0 && (
          <li role="presentation" className="px-3 py-2 text-body-sm text-sepia-700 italic">
            {loading ? 'Buscando…' : emptyText}
          </li>
        )}
      </ul>
    </div>
  );
}
