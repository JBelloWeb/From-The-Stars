import { Plus } from '@phosphor-icons/react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { QuoteCard } from '@/components/QuoteCard';
import { EstadoSync } from '@/features/citas/components/EstadoSync';
import { useFiltrosCitas } from '@/features/citas/filtros';
import type { CitaFila } from '@/features/citas/tipos';
import { mensajeDeError } from '../api';

const NARRADOR = '__narrador__';
const VISIBLES = 6;

/**
 * Citas de un libro o de una saga (§3.3): filtrables por personaje, con "+ Cita" que precarga el
 * libro y "Ver todas" que abre el cajón ya filtrado.
 */
export function CitasDe({
  titulo,
  citas,
  cargando,
  error,
  libro,
  saga,
}: {
  titulo: string;
  citas: CitaFila[] | undefined;
  cargando: boolean;
  error: unknown;
  /** Libro para "+ Cita" y "Ver todas" (en la ficha del libro). */
  libro?: { id: string; titulo: string };
  /** Saga para "Ver todas" (en la ficha de la saga). */
  saga?: { id: string };
}) {
  const navigate = useNavigate();
  const [personaje, setPersonaje] = useState<string | null>(null);
  const [todas, setTodas] = useState(false);
  const lista = citas ?? [];

  const personajes = new Map<string, string>();
  for (const c of lista)
    personajes.set(c.personaje_id ?? NARRADOR, c.personaje_nombre ?? 'Narrador');
  const filtradas = personaje
    ? lista.filter((c) => (c.personaje_id ?? NARRADOR) === personaje)
    : lista;
  const visibles = todas ? filtradas : filtradas.slice(0, VISIBLES);

  const verEnCajon = () => {
    const f = useFiltrosCitas.getState();
    f.limpiar();
    f.set({ origen: 'usuario' });
    if (libro) f.setLibro(libro);
    else if (saga) f.set({ sagaId: saga.id });
    void navigate('/citas');
  };

  return (
    <section aria-labelledby="citas-de-titulo" className="mt-8">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="citas-de-titulo" className="text-title text-marfil-100">
          {titulo} {citas && <span className="text-bruma-300">({lista.length})</span>}
        </h2>
        {libro && (
          <Link
            to={`/citas/nueva?libro=${libro.id}`}
            aria-label="Nueva cita de este libro"
            className="inline-flex min-h-11 items-center gap-1 rounded-control px-2 text-label text-laton-400"
          >
            <Plus size={20} aria-hidden="true" /> Cita
          </Link>
        )}
      </div>

      {cargando ? (
        <p role="status" className="text-body-sm text-bruma-300">
          Abriendo el cajón…
        </p>
      ) : error ? (
        <p role="alert" className="text-body-sm text-error-noche">
          {mensajeDeError(error)}
        </p>
      ) : lista.length === 0 ? (
        <p className="text-body-sm text-bruma-300">
          Todavía no guardaste citas {libro ? 'de este libro' : 'de esta saga'}.
        </p>
      ) : (
        <>
          {personajes.size > 1 && (
            <div
              role="group"
              aria-label="Filtrar por personaje"
              className="-mx-screen mb-3 flex gap-2 overflow-x-auto px-screen"
            >
              {[...personajes].map(([id, nombre]) => (
                <Chip
                  key={id}
                  selected={personaje === id}
                  onToggle={(on) => setPersonaje(on ? id : null)}
                >
                  {nombre}
                </Chip>
              ))}
            </div>
          )}
          <ul className="flex flex-col gap-5" aria-label={titulo}>
            {visibles.map((c) => (
              <li key={c.id}>
                <Link to={`/citas/${c.id}`} className="block rounded-paper">
                  <QuoteCard
                    id={c.id}
                    texto={c.texto}
                    personaje={c.personaje_nombre}
                    libro={c.libro_titulo}
                    categorias={[]}
                    sellada={c.favorita}
                    lang={c.idioma !== 'es' ? c.idioma : undefined}
                    footer={<EstadoSync pendiente={c.pendiente} />}
                  />
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {!todas && filtradas.length > VISIBLES && (
              <Button variant="secondary" compact onClick={() => setTodas(true)}>
                Mostrar las {filtradas.length}
              </Button>
            )}
            <Button variant="tertiary" compact onClick={verEnCajon}>
              Ver en el cajón
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
