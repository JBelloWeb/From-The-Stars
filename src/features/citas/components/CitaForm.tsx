import { useState, type FormEvent } from 'react';
import { Firma } from '@/components/QuoteCard';
import { Paper } from '@/components/Paper';
import { PaperInput, PaperTextarea } from '@/components/PaperInput';
import { firma } from '@/lib/firma';
import { useCategorias } from '../hooks';
import { aInput, validarCita, type CampoCita, type CitaFormState } from '../formulario';
import { PAGINA_MAX, TEXTO_MAX, type CitaInput } from '../tipos';
import { CategoriasPicker } from './CategoriasPicker';
import { LibroCombobox } from './LibroCombobox';
import { PersonajeCombobox } from './PersonajeCombobox';

export interface CitaFormProps {
  formId: string;
  initial: CitaFormState;
  onSubmit: (input: CitaInput) => void;
  /** Error al guardar (duplicada, sin conexión…). */
  submitError?: string | null;
}

/** Formulario de alta/edición: todo es un papel. */
export function CitaForm({ formId, initial, onSubmit, submitError }: CitaFormProps) {
  const [s, setS] = useState<CitaFormState>(initial);
  const [tocados, setTocados] = useState<Partial<Record<CampoCita, boolean>>>({});
  const [enviado, setEnviado] = useState(false);
  const { grupos, isLoading: cargandoCategorias } = useCategorias();

  const errores = validarCita(s);
  const ver = (c: CampoCita) => ((enviado || tocados[c]) && errores[c]) || undefined;
  const tocar = (c: CampoCita) => () => setTocados((t) => ({ ...t, [c]: true }));
  const set = <K extends keyof CitaFormState>(k: K, v: CitaFormState[K]) =>
    setS((prev) => ({ ...prev, [k]: v }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setEnviado(true);
    if (Object.keys(errores).length > 0) {
      const primero = (['texto', 'libro', 'pagina', 'idioma', 'nota'] as CampoCita[]).find(
        (c) => errores[c],
      );
      document.querySelector<HTMLElement>(`#${formId}-${primero}`)?.focus();
      return;
    }
    onSubmit(aInput(s));
  };

  return (
    <form id={formId} onSubmit={submit} noValidate>
      <Paper seed={formId} flat className="mt-2">
        <div className="flex flex-col gap-5">
          <PaperTextarea
            id={`${formId}-texto`}
            label="Cita *"
            tone="quote"
            value={s.texto}
            onChange={(e) => set('texto', e.target.value)}
            onBlur={tocar('texto')}
            error={ver('texto')}
            hint={`${s.texto.trim().length} / ${TEXTO_MAX}`}
            placeholder="Pegá o escribí la cita, tal cual está en el libro."
            lang={s.idioma.trim() || undefined}
            required
            aria-required="true"
          />

          <LibroCombobox
            value={s.libro}
            required
            onChange={(libro) => {
              setS((prev) => ({
                ...prev,
                libro,
                // Cambiar de libro (y de saga) invalida el personaje elegido.
                personaje:
                  prev.libro?.id === libro.id ||
                  (libro.saga_id && prev.libro?.saga_id === libro.saga_id)
                    ? prev.personaje
                    : null,
              }));
              setTocados((t) => ({ ...t, libro: true }));
            }}
            error={ver('libro')}
          />

          <PersonajeCombobox
            libro={s.libro}
            value={s.personaje}
            onChange={(p) => set('personaje', p)}
          />

          <div className="grid grid-cols-2 gap-4">
            <PaperInput
              id={`${formId}-pagina`}
              label="Página / capítulo"
              value={s.pagina}
              onChange={(e) => set('pagina', e.target.value)}
              onBlur={tocar('pagina')}
              error={ver('pagina')}
              placeholder="45, cap. 12…"
              maxLength={PAGINA_MAX + 5}
            />
            <PaperInput
              id={`${formId}-idioma`}
              label="Idioma"
              value={s.idioma}
              onChange={(e) => set('idioma', e.target.value)}
              onBlur={tocar('idioma')}
              error={ver('idioma')}
              hint="Nunca se traduce."
              autoCapitalize="off"
              spellCheck={false}
              maxLength={5}
            />
          </div>

          <CategoriasPicker
            grupos={grupos}
            value={s.categorias}
            onChange={(ids) => set('categorias', ids)}
            loading={cargandoCategorias}
          />

          <PaperTextarea
            id={`${formId}-nota`}
            label="Nota personal"
            value={s.nota}
            onChange={(e) => set('nota', e.target.value)}
            onBlur={tocar('nota')}
            error={ver('nota')}
            hint="Por qué te gusta. Nunca se usa en las cartas."
            rows={2}
          />

          <div className="flex flex-col">
            <Casilla
              checked={s.favorita}
              onChange={(v) => set('favorita', v)}
              label="Sellar como favorita"
            />
            <Casilla
              checked={s.excluirDeCartas}
              onChange={(v) => set('excluirDeCartas', v)}
              label="No usarla para responder cartas"
            />
          </div>

          <div className="border-t border-dashed border-sepia-500 pt-4">
            <p className="mb-1 text-caption text-sepia-700 uppercase">Así se va a firmar</p>
            <div
              aria-live="polite"
              data-testid="firma-preview"
              data-firma={firma({ personaje: s.personaje?.nombre, libro: s.libro?.titulo })}
            >
              <Firma personaje={s.personaje?.nombre} libro={s.libro?.titulo} />
            </div>
          </div>

          {submitError && (
            <p role="alert" className="text-body text-error-papel">
              {submitError}
            </p>
          )}
        </div>
      </Paper>
    </form>
  );
}

function Casilla({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body text-tinta-900">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-5 accent-laton-600"
      />
      {label}
    </label>
  );
}
