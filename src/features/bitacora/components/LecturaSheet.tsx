import { useState, type FormEvent } from 'react';
import { Button } from '@/components/Button';
import { Paper } from '@/components/Paper';
import { PaperTextarea } from '@/components/PaperInput';
import { Sheet } from '@/components/Sheet';
import { toast } from '@/stores/toast';
import { mensajeDeError } from '../api';
import { useActualizarLectura, useBorrarLectura, useCrearLectura, usePuntuar } from '../hooks';
import { desdeFechaDb, hoyIso, validarLectura, type LecturaForm } from '../reglas';
import { REFLEXION_MAX, type EstadoLectura, type Lectura } from '../tipos';
import { CamposFecha } from './CamposFecha';
import { EstrellasPuntuacion } from './Estrellas';

export type ModoLectura =
  { tipo: 'crear' } | { tipo: 'editar'; lectura: Lectura } | { tipo: 'terminar'; lectura: Lectura };

function formInicial(modo: ModoLectura): LecturaForm {
  if (modo.tipo === 'crear')
    return { precision: 'dia', inicio: '', fin: '', estado: 'terminada', reflexion: '' };
  const l = modo.lectura;
  return {
    precision: l.precision_fecha,
    inicio: desdeFechaDb(l.fecha_inicio, l.precision_fecha),
    fin:
      modo.tipo === 'terminar'
        ? desdeFechaDb(hoyIso(), l.precision_fecha)
        : desdeFechaDb(l.fecha_fin, l.precision_fecha),
    estado: modo.tipo === 'terminar' ? 'terminada' : l.estado,
    reflexion: l.reflexion ?? '',
  };
}

const TITULO = {
  crear: 'Agregar lectura',
  editar: 'Editar lectura',
  terminar: 'Lo terminé',
} as const;

/**
 * Hoja para agregar una lectura (p. ej. una vieja, sin fechas), editarla o terminarla. Al
 * terminar se ofrece puntuar el libro y escribir la reflexión de esa lectura (§3.3).
 */
export function LecturaSheet({
  libroId,
  modo,
  onClose,
  puntuacion,
  hayEnCurso,
}: {
  libroId: string;
  modo: ModoLectura | null;
  onClose: () => void;
  puntuacion: number | null;
  /** Si ya hay una lectura en curso, una nueva no puede estar en curso. */
  hayEnCurso: boolean;
}) {
  return (
    <Sheet open={modo !== null} onClose={onClose} title={modo ? tituloDe(modo) : ''}>
      {modo && (
        <Contenido
          key={modo.tipo === 'crear' ? 'crear' : `${modo.tipo}-${modo.lectura.id}`}
          libroId={libroId}
          modo={modo}
          onClose={onClose}
          puntuacion={puntuacion}
          hayEnCurso={hayEnCurso}
        />
      )}
    </Sheet>
  );
}

function tituloDe(modo: ModoLectura) {
  return TITULO[modo.tipo];
}

function Contenido({
  libroId,
  modo,
  onClose,
  puntuacion,
  hayEnCurso,
}: {
  libroId: string;
  modo: ModoLectura;
  onClose: () => void;
  puntuacion: number | null;
  hayEnCurso: boolean;
}) {
  const [f, setF] = useState(() => formInicial(modo));
  const [estrellas, setEstrellas] = useState(puntuacion);
  const [intentado, setIntentado] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const crear = useCrearLectura(libroId);
  const actualizar = useActualizarLectura();
  const borrar = useBorrarLectura();
  const puntuar = usePuntuar(libroId);
  const v = validarLectura(f);
  const reflexionError =
    f.reflexion.length > REFLEXION_MAX ? `Hasta ${REFLEXION_MAX} caracteres.` : undefined;
  const pendiente = crear.isPending || actualizar.isPending || puntuar.isPending;
  const error = crear.error ?? actualizar.error ?? puntuar.error;
  const set = (c: Partial<LecturaForm>) => setF((p) => ({ ...p, ...c }));

  const puedeEnCurso =
    !hayEnCurso || (modo.tipo === 'editar' && modo.lectura.estado === 'en_curso');

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (Object.keys(v.errores).length || reflexionError || pendiente) return;
    const input = {
      estado: f.estado,
      fecha_inicio: v.fechaInicio,
      fecha_fin: f.estado === 'en_curso' ? null : v.fechaFin,
      precision_fecha: f.precision,
      reflexion: f.reflexion.trim() || null,
    };
    try {
      if (modo.tipo === 'crear') await crear.mutateAsync(input);
      else await actualizar.mutateAsync({ id: modo.lectura.id, input });
      if (modo.tipo === 'terminar' && estrellas !== puntuacion)
        await puntuar.mutateAsync(estrellas);
      toast(modo.tipo === 'terminar' ? 'Lectura terminada' : 'Lectura guardada', 'success');
      onClose();
    } catch {
      // El error queda en la mutación y se muestra abajo.
    }
  };

  const ver = (c: 'inicio' | 'fin') =>
    intentado || (c === 'fin' ? f.fin : f.inicio) ? v.errores[c] : undefined;

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="max-h-[75dvh] overflow-y-auto">
      <Paper seed="lectura" flat>
        <div className="flex flex-col gap-5">
          {modo.tipo !== 'terminar' && (
            <fieldset>
              <legend className="mb-1 text-label text-tinta-700">Estado</legend>
              <div className="flex gap-2">
                {(
                  [
                    ['terminada', 'Terminada'],
                    ['en_curso', 'En curso'],
                  ] as [EstadoLectura, string][]
                ).map(([id, etiqueta]) => (
                  <Button
                    key={id}
                    variant="secondary"
                    surface="paper"
                    compact
                    aria-pressed={f.estado === id}
                    disabled={id === 'en_curso' && !puedeEnCurso}
                    className={f.estado === id ? 'bg-laton-400 text-noche-900' : undefined}
                    onClick={() => set({ estado: id, fin: id === 'en_curso' ? '' : f.fin })}
                  >
                    {etiqueta}
                  </Button>
                ))}
              </div>
              {!puedeEnCurso && (
                <p className="mt-1 text-body-sm text-sepia-700">
                  Ya hay una lectura en curso de este libro.
                </p>
              )}
            </fieldset>
          )}

          <CamposFecha
            precision={f.precision}
            inicio={f.inicio}
            fin={f.fin}
            mostrarFin={f.estado === 'terminada'}
            errores={{ inicio: ver('inicio'), fin: ver('fin') }}
            avisoInicio={v.avisos.inicio}
            onChange={set}
          />

          {modo.tipo === 'terminar' && (
            <div className="flex flex-col gap-1">
              <span className="text-label text-tinta-700">¿Cuánto te gustó?</span>
              <EstrellasPuntuacion valor={estrellas} onChange={setEstrellas} />
            </div>
          )}

          <PaperTextarea
            label="Reflexión de esta lectura (opcional)"
            tone="quote"
            value={f.reflexion}
            error={reflexionError}
            onChange={(e) => set({ reflexion: e.target.value })}
            placeholder="Lo que te dejó esta vez…"
            maxHeightVh={30}
          />

          {error && (
            <p role="alert" className="text-body-sm text-error-papel">
              {mensajeDeError(error)}
            </p>
          )}
        </div>
      </Paper>

      <div className="mt-4 flex flex-col gap-2">
        <Button type="submit" block disabled={pendiente}>
          {pendiente ? 'Guardando…' : modo.tipo === 'terminar' ? 'Guardar' : 'Guardar lectura'}
        </Button>
        {modo.tipo === 'editar' &&
          (confirmarBorrado ? (
            <Button
              variant="destructive"
              block
              disabled={borrar.isPending}
              onClick={() =>
                borrar.mutate(modo.lectura.id, {
                  onSuccess: () => {
                    toast('Lectura borrada', 'info');
                    onClose();
                  },
                  onError: (e) => toast(mensajeDeError(e), 'error'),
                })
              }
            >
              {borrar.isPending ? 'Borrando…' : 'Sí, borrar esta lectura'}
            </Button>
          ) : (
            <Button variant="tertiary" block onClick={() => setConfirmarBorrado(true)}>
              Borrar lectura
            </Button>
          ))}
      </div>
    </form>
  );
}
