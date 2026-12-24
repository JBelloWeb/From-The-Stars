import { useState } from 'react';
import { CabeceraFormulario } from '@/components/CabeceraFormulario';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useLibro } from '@/features/bitacora/hooks';
import { Button } from '@/components/Button';
import { Paper } from '@/components/Paper';
import { toast } from '@/stores/toast';
import { mensajeDeError } from './api';
import { CitaForm } from './components/CitaForm';
import { FORM_VACIO, estadoDesdeCita, type CitaFormState } from './formulario';
import { ConfirmarQuemar } from './components/ConfirmarQuemar';
import { useBorrarCita, useCita, useGuardarCita } from './hooks';

const avisarGuardada = (estado: 'guardada' | 'pendiente') =>
  estado === 'guardada'
    ? toast('Cita guardada', 'success')
    : toast('Guardada en este dispositivo: se sube sola al volver la conexión', 'success', 4000);

export function CitaNuevaPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // "+ Cita" desde la ficha del libro: llega con ?libro=<id> y el libro queda precargado.
  const libroId = params.get('libro') ?? '';
  const libro = useLibro(libroId);
  const guardar = useGuardarCita();
  const formId = 'cita-nueva';
  const volver = libroId ? `/libros/${libroId}` : '/citas';

  const onSubmit = (estado: CitaFormState) => {
    if (guardar.isPending) return;
    guardar.mutate(
      { estado },
      {
        onSuccess: (fin) => {
          avisarGuardada(fin.estado);
          void navigate(volver);
        },
      },
    );
  };

  const esperandoLibro = Boolean(libroId) && libro.isPending;
  const initial =
    libroId && libro.data
      ? {
          ...FORM_VACIO,
          libro: {
            id: libro.data.id,
            titulo: libro.data.titulo,
            autor: libro.data.autor,
            saga_id: libro.data.saga_id,
            saga_nombre: libro.data.saga_nombre,
            origen: 'usuario',
          },
          idioma: libro.data.idioma,
        }
      : FORM_VACIO;

  return (
    <main className="mx-auto max-w-content px-screen pb-6">
      <CabeceraFormulario
        titulo="Nueva cita"
        cerrar={volver}
        formId={formId}
        guardando={guardar.isPending}
      />
      {esperandoLibro ? (
        <p role="status" className="mt-6 text-center text-body text-bruma-300">
          Abriendo el libro…
        </p>
      ) : (
        <CitaForm
          key={libro.data?.id ?? 'sin-libro'}
          formId={formId}
          initial={initial}
          onSubmit={onSubmit}
          submitError={guardar.isError ? mensajeDeError(guardar.error, 'cita') : null}
        />
      )}
    </main>
  );
}

export function CitaEditarPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const cita = useCita(id);
  const guardar = useGuardarCita();
  const borrar = useBorrarCita();
  const [confirmar, setConfirmar] = useState(false);
  const formId = 'cita-editar';

  const onSubmit = (estado: CitaFormState) => {
    if (guardar.isPending || cita.isPending || cita.isLoadingError) return;
    guardar.mutate(
      { estado, previa: cita.data },
      {
        onSuccess: (fin) => {
          avisarGuardada(fin.estado);
          void navigate(`/citas/${id}`, { replace: true });
        },
      },
    );
  };

  return (
    <main className="mx-auto max-w-content px-screen pb-6">
      <CabeceraFormulario
        titulo="Editar cita"
        cerrar={`/citas/${id}`}
        formId={formId}
        guardando={guardar.isPending}
      />
      {cita.isPending ? (
        <p role="status" className="mt-6 text-center text-body text-bruma-300">
          Buscando la cita en el cajón…
        </p>
      ) : cita.isLoadingError ? (
        <Paper seed="editar-error" className="mt-4 text-center">
          <p className="font-quote text-q-body">{mensajeDeError(cita.error)}</p>
        </Paper>
      ) : cita.data.origen === 'base' ? (
        <Paper seed="editar-base" className="mt-4 text-center">
          <p className="font-quote text-q-body">
            Las citas de la biblioteca de las estrellas no se editan: solo se sellan o se apartan de
            las cartas.
          </p>
        </Paper>
      ) : (
        <>
          <CitaForm
            key={cita.data.id}
            formId={formId}
            initial={estadoDesdeCita(cita.data)}
            onSubmit={onSubmit}
            submitError={guardar.isError ? mensajeDeError(guardar.error, 'cita') : null}
          />
          <div className="mt-8">
            <Button variant="destructive" block onClick={() => setConfirmar(true)}>
              Eliminar cita
            </Button>
          </div>
          <ConfirmarQuemar
            open={confirmar}
            onClose={() => setConfirmar(false)}
            pending={borrar.isPending}
            onConfirm={() =>
              borrar.mutate(id, {
                onSuccess: () => {
                  toast('Cita quemada', 'info');
                  void navigate('/citas', { replace: true });
                },
                onError: (e) => {
                  setConfirmar(false);
                  toast(mensajeDeError(e), 'error');
                },
              })
            }
          />
        </>
      )}
    </main>
  );
}
