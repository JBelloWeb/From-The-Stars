import { X } from '@phosphor-icons/react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Button } from '@/components/Button';
import { Paper } from '@/components/Paper';
import { Sheet } from '@/components/Sheet';
import { toast } from '@/stores/toast';
import { mensajeDeError } from './api';
import { LibroForm } from './components/LibroForm';
import {
  LIBRO_VACIO,
  aLibroInput,
  estadoDesdeLibro,
  lecturaInicial,
  type LibroFormState,
} from './formulario';
import { useActualizarLibro, useBorrarLibro, useCrearLibro, useLibro } from './hooks';

function Cabecera({
  titulo,
  cerrar,
  formId,
  guardando,
}: {
  titulo: string;
  cerrar: string;
  formId: string;
  guardando: boolean;
}) {
  return (
    <header className="flex min-h-14 items-center gap-2 pt-[env(safe-area-inset-top)]">
      <Link
        to={cerrar}
        aria-label="Cerrar sin guardar"
        className="-ml-2 grid size-11 place-items-center rounded-full text-marfil-100"
      >
        <X size={24} weight="light" aria-hidden="true" />
      </Link>
      <h1 className="flex-1 text-title text-marfil-100">{titulo}</h1>
      <button
        type="submit"
        form={formId}
        aria-disabled={guardando || undefined}
        className="min-h-11 px-2 text-label text-laton-400 aria-disabled:opacity-40"
      >
        {guardando ? 'Guardando…' : 'Guardar'}
      </button>
    </header>
  );
}

export function LibroNuevoPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const crear = useCrearLibro();
  const formId = 'libro-nuevo';
  const sagaId = params.get('saga');
  const sagaNombre = params.get('nombre');
  const [initial] = useState<LibroFormState>(() => ({
    ...LIBRO_VACIO,
    saga: sagaId && sagaNombre ? { id: sagaId, nombre: sagaNombre } : null,
  }));
  const volver = sagaId ? `/sagas/${sagaId}` : '/bitacora';

  const onSubmit = (s: LibroFormState) => {
    if (crear.isPending) return;
    crear.mutate(
      { input: aLibroInput(s), lectura: lecturaInicial(s), portada: s.portada },
      {
        onSuccess: (id) => {
          toast('Libro en la estantería', 'success');
          void navigate(`/libros/${id}`, { replace: true });
        },
      },
    );
  };

  return (
    <main className="mx-auto max-w-content px-screen pb-6">
      <Cabecera titulo="Nuevo libro" cerrar={volver} formId={formId} guardando={crear.isPending} />
      <LibroForm
        formId={formId}
        modo="crear"
        initial={initial}
        onSubmit={onSubmit}
        submitError={crear.isError ? mensajeDeError(crear.error) : null}
      />
    </main>
  );
}

export function LibroEditarPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const libro = useLibro(id);
  const guardar = useActualizarLibro(id);
  const borrar = useBorrarLibro();
  const [confirmar, setConfirmar] = useState(false);
  const formId = 'libro-editar';

  const onSubmit = (s: LibroFormState) => {
    if (guardar.isPending || !libro.data) return;
    guardar.mutate(
      {
        input: {
          ...aLibroInput(s),
          estado: s.estado !== libro.data.estado ? s.estado : undefined,
        },
        portada: s.portada,
        portadaAnterior: libro.data.portada_url,
      },
      {
        onSuccess: () => {
          toast('Libro guardado', 'success');
          void navigate(`/libros/${id}`, { replace: true });
        },
      },
    );
  };

  return (
    <main className="mx-auto max-w-content px-screen pb-6">
      <Cabecera
        titulo="Editar libro"
        cerrar={`/libros/${id}`}
        formId={formId}
        guardando={guardar.isPending}
      />
      {libro.isPending ? (
        <p role="status" className="mt-6 text-center text-body text-bruma-300">
          Buscando el libro en la estantería…
        </p>
      ) : libro.isError ? (
        <Paper seed="libro-editar-error" className="mt-4 text-center">
          <p className="font-quote text-q-body">{mensajeDeError(libro.error)}</p>
        </Paper>
      ) : (
        <>
          <LibroForm
            key={libro.data.id}
            formId={formId}
            modo="editar"
            libroId={libro.data.id}
            initial={estadoDesdeLibro(libro.data)}
            portadaActual={libro.data.portada_src}
            onSubmit={onSubmit}
            submitError={guardar.isError ? mensajeDeError(guardar.error) : null}
          />
          <div className="mt-8">
            <Button variant="destructive" block onClick={() => setConfirmar(true)}>
              Sacar de la estantería
            </Button>
          </div>
          <Sheet open={confirmar} onClose={() => setConfirmar(false)} title="¿Sacar este libro?">
            <p className="mb-4 text-body text-bruma-300">
              Se borran «{libro.data.titulo}», sus lecturas y su reflexión. Si tiene citas, primero
              hay que moverlas o quemarlas.
            </p>
            <div className="flex flex-col gap-2">
              <Button
                variant="destructive"
                block
                disabled={borrar.isPending}
                onClick={() =>
                  borrar.mutate(
                    { id, portada: libro.data.portada_url },
                    {
                      onSuccess: () => {
                        toast('Libro fuera de la estantería', 'info');
                        void navigate('/bitacora', { replace: true });
                      },
                      onError: (e) => {
                        setConfirmar(false);
                        toast(mensajeDeError(e), 'error');
                      },
                    },
                  )
                }
              >
                {borrar.isPending ? 'Sacando…' : 'Sí, sacarlo'}
              </Button>
              <Button variant="tertiary" block onClick={() => setConfirmar(false)}>
                Cancelar
              </Button>
            </div>
          </Sheet>
        </>
      )}
    </main>
  );
}
