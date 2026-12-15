import { PaperInput } from '@/components/PaperInput';
import { cn } from '@/lib/cn';
import { convertirPrecision, hoyIso } from '../reglas';
import type { PrecisionFecha } from '../tipos';

const PRECISIONES: { id: PrecisionFecha; etiqueta: string }[] = [
  { id: 'dia', etiqueta: 'Día' },
  { id: 'mes', etiqueta: 'Mes' },
  { id: 'anio', etiqueta: 'Solo año' },
];

const TIPO_INPUT: Record<PrecisionFecha, 'date' | 'month' | 'text'> = {
  dia: 'date',
  mes: 'month',
  anio: 'text',
};

/**
 * Fechas de una lectura con precisión parcial (lecturas viejas: solo año, o año y mes).
 * `mostrarFin = false` oculta la fecha de fin (lectura en curso).
 */
export function CamposFecha({
  precision,
  inicio,
  fin,
  mostrarFin = true,
  errores,
  avisoInicio,
  onChange,
}: {
  precision: PrecisionFecha;
  inicio: string;
  fin: string;
  mostrarFin?: boolean;
  errores: { inicio?: string; fin?: string };
  avisoInicio?: string;
  onChange: (c: { precision?: PrecisionFecha; inicio?: string; fin?: string }) => void;
}) {
  const tipo = TIPO_INPUT[precision];
  const max =
    precision === 'dia' ? hoyIso() : precision === 'mes' ? hoyIso().slice(0, 7) : undefined;
  const extra =
    precision === 'anio'
      ? { inputMode: 'numeric' as const, pattern: '\\d{4}', placeholder: 'AAAA', maxLength: 4 }
      : precision === 'mes'
        ? { placeholder: 'AAAA-MM' }
        : {};

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-label text-tinta-700">Fechas (opcionales)</legend>
      <div role="group" aria-label="Precisión de las fechas" className="flex gap-2">
        {PRECISIONES.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={precision === p.id}
            onClick={() =>
              onChange({
                precision: p.id,
                inicio: convertirPrecision(inicio, precision, p.id),
                fin: convertirPrecision(fin, precision, p.id),
              })
            }
            className="group inline-flex min-h-11 items-center"
          >
            <span
              className={cn(
                'inline-flex h-8 items-center rounded-pill px-3 text-caption',
                precision === p.id
                  ? 'bg-laton-400 text-noche-900'
                  : 'border border-sepia-500 bg-papel-200 text-tinta-700',
              )}
            >
              {p.etiqueta}
            </span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <PaperInput
          label="Empecé"
          type={tipo}
          value={inicio}
          error={errores.inicio}
          hint={avisoInicio}
          onChange={(e) => onChange({ inicio: e.target.value })}
          {...extra}
        />
        {mostrarFin && (
          <PaperInput
            label="Terminé"
            type={tipo}
            value={fin}
            max={max}
            error={errores.fin}
            onChange={(e) => onChange({ fin: e.target.value })}
            {...extra}
          />
        )}
      </div>
    </fieldset>
  );
}
