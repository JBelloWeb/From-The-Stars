import {
  Book,
  BookBookmark,
  BookOpen,
  DeviceTablet,
  Headphones,
  SealCheck,
  type Icon,
} from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';
import { Combobox } from '@/components/Combobox';
import { Eleccion } from '@/components/Eleccion';
import { PaperInput } from '@/components/PaperInput';
import { Paper } from '@/components/Paper';
import { normalizarTexto } from '@/features/citas/importar';
import { useEstante, useSagasResumen } from '../hooks';
import { hoyIso } from '../reglas';
import { ETIQUETA_ESTADO, ETIQUETA_FORMATO, type EstadoLibro, type Formato } from '../tipos';
import { validarLibro, type CampoLibro, type LibroFormState } from '../formulario';
import { CamposFecha } from './CamposFecha';
import { PortadaPicker } from './PortadaPicker';

const ICONO_ESTADO: Record<EstadoLibro, Icon> = {
  por_leer: BookBookmark,
  leyendo: BookOpen,
  terminado: SealCheck,
};
const ICONO_FORMATO: Record<Formato, Icon> = {
  papel: Book,
  ebook: DeviceTablet,
  audio: Headphones,
};
const ESTADOS = (Object.keys(ETIQUETA_ESTADO) as EstadoLibro[]).map((id) => ({
  id,
  etiqueta: ETIQUETA_ESTADO[id],
  icono: ICONO_ESTADO[id],
}));
const FORMATOS = (Object.keys(ETIQUETA_FORMATO) as Formato[]).map((id) => ({
  id,
  etiqueta: ETIQUETA_FORMATO[id],
  icono: ICONO_FORMATO[id],
}));

/**
 * Formulario de libro (§3.4). En el alta, el estado inicial crea la lectura correspondiente; en la
 * edición, el estado es una corrección manual (el servidor lo vuelve a derivar si cambian las lecturas).
 */
export function LibroForm({
  formId,
  modo,
  initial,
  libroId,
  portadaActual,
  onSubmit,
  submitError,
}: {
  formId: string;
  modo: 'crear' | 'editar';
  initial: LibroFormState;
  libroId?: string;
  portadaActual?: string | null;
  onSubmit: (s: LibroFormState) => void;
  submitError: string | null;
}) {
  const [s, setS] = useState(initial);
  const [intentado, setIntentado] = useState(false);
  const [duplicadoVisto, setDuplicadoVisto] = useState(false);
  const [sagaQuery, setSagaQuery] = useState('');
  const { data: estante = [] } = useEstante();
  const { data: sagas = [] } = useSagasResumen();
  const hoy = hoyIso();
  const { errores, avisos } = validarLibro(s, { modo, estante, libroId, hoy });
  const ver = (c: CampoLibro) => (intentado ? errores[c] : undefined);
  const set = (c: Partial<LibroFormState>) => setS((p) => ({ ...p, ...c }));

  const q = normalizarTexto(sagaQuery);
  const opcionesSaga = sagas
    .filter((g) => !q || normalizarTexto(g.nombre).includes(q))
    .map((g) => ({ id: g.id, label: g.nombre, hint: g.autor ?? undefined }));

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    const primero = (['titulo', 'autor', 'saga', 'orden', 'inicio', 'fin'] as CampoLibro[]).find(
      (c) => errores[c],
    );
    if (primero) {
      document.querySelector<HTMLElement>(`#${formId} [aria-invalid="true"]`)?.focus();
      return;
    }
    if (avisos.duplicado && !duplicadoVisto) {
      setDuplicadoVisto(true);
      return;
    }
    onSubmit(s);
  };

  return (
    <form id={formId} noValidate onSubmit={enviar} className="mt-2">
      <Paper seed={formId} flat>
        <div className="flex flex-col gap-6">
          <PaperInput
            label="Título"
            required
            aria-required="true"
            placeholder="Como figura en la tapa"
            value={s.titulo}
            onChange={(e) => {
              set({ titulo: e.target.value });
              setDuplicadoVisto(false);
            }}
            error={ver('titulo')}
            maxLength={300}
            autoFocus={modo === 'crear'}
            fieldClassName="font-quote text-q-feature"
          />
          <PaperInput
            label="Autor"
            placeholder="Si son varios, separados por coma"
            value={s.autor}
            onChange={(e) => {
              set({ autor: e.target.value });
              setDuplicadoVisto(false);
            }}
            error={ver('autor')}
            maxLength={200}
          />

          {duplicadoVisto && avisos.duplicado && (
            <p role="alert" className="text-body-sm text-error-papel">
              {avisos.duplicado}
            </p>
          )}

          <div className="flex flex-col gap-3">
            <Combobox
              label="Saga"
              selectedLabel={s.saga ? ('nueva' in s.saga ? s.saga.nueva : s.saga.nombre) : null}
              query={sagaQuery}
              onQueryChange={setSagaQuery}
              options={opcionesSaga}
              onSelect={(o) => set({ saga: { id: o.id, nombre: o.label } })}
              onCreate={(nombre) => set({ saga: { nueva: nombre } })}
              createLabel={(n) => `Nueva saga «${n}»`}
              placeholder="Buscar o crear saga"
              emptyText="Escribí el nombre para buscarla o crearla."
              error={ver('saga')}
            />
            {s.saga && (
              <div className="flex items-end gap-3">
                <PaperInput
                  label="Orden en la saga"
                  placeholder="1, 2… o 2,5"
                  inputMode="decimal"
                  value={s.orden}
                  onChange={(e) => set({ orden: e.target.value })}
                  error={ver('orden') ?? (s.orden && errores.orden ? errores.orden : undefined)}
                  className="flex-1"
                  maxLength={5}
                />
                <button
                  type="button"
                  onClick={() => set({ saga: null, orden: '' })}
                  className="min-h-11 px-2 text-body-sm text-lacre-600 underline underline-offset-4"
                >
                  Sin saga
                </button>
              </div>
            )}
          </div>

          {modo === 'crear' ? (
            <>
              <Eleccion
                etiqueta="¿Cómo está?"
                opciones={ESTADOS}
                valor={s.estado}
                onChange={(estado) =>
                  set({
                    estado: estado ?? 'por_leer',
                    inicio: estado === 'leyendo' && !s.inicio ? hoy : s.inicio,
                  })
                }
              />
              {s.estado !== 'por_leer' && (
                <CamposFecha
                  precision={s.precision}
                  inicio={s.inicio}
                  fin={s.fin}
                  mostrarFin={s.estado === 'terminado'}
                  errores={{
                    inicio: ver('inicio'),
                    fin: ver('fin') ?? (s.fin ? errores.fin : undefined),
                  }}
                  avisoInicio={avisos.inicio}
                  onChange={(c) => set(c)}
                />
              )}
            </>
          ) : (
            <Eleccion
              etiqueta="Estado"
              descripcion="Sale solo de las lecturas; cambialo acá solo para corregirlo."
              opciones={ESTADOS}
              valor={s.estado}
              onChange={(estado) => set({ estado: estado ?? s.estado })}
            />
          )}

          <Eleccion
            etiqueta="Formato"
            opciones={FORMATOS}
            valor={s.formato}
            onChange={(formato) => set({ formato })}
            permitirNinguna
          />

          <PortadaPicker
            actualSrc={portadaActual ?? null}
            titulo={s.titulo}
            autor={s.autor}
            valor={s.portada}
            onChange={(portada) => set({ portada })}
          />

          {submitError && (
            <p role="alert" className="text-body-sm text-error-papel">
              {submitError}
            </p>
          )}
        </div>
      </Paper>
    </form>
  );
}
