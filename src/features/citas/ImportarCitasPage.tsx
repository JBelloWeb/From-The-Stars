import { CheckCircle, Copy, Sparkle, WarningCircle } from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/Button';
import { PageHeader } from '@/components/PageHeader';
import { Paper } from '@/components/Paper';
import { PaperInput, PaperTextarea } from '@/components/PaperInput';
import { cn } from '@/lib/cn';
import { hashesExistentes, mensajeDeError, type PlanImportacion } from './api';
import { LibroCombobox } from './components/LibroCombobox';
import { useDebounced, useImportarCitas, useLibros } from './hooks';
import {
  buscarLibroPorTitulo,
  hashTexto,
  marcarDuplicados,
  normalizarTexto,
  parsearImportacion,
  validarBloque,
  type BloqueImportado,
} from './importar';
import { IDIOMA_RE, type Libro } from './tipos';

type Estado = 'ok' | 'nuevo' | 'duplicada' | 'error';

interface Informe {
  archivadas: number;
  omitidas: number;
  conError: number;
}

const EJEMPLO = `"No dejes que el miedo decida por vos."
— Feyre, Una corte de rosas y espinas (p. 123)`;

/** Importación masiva por texto pegado: pegar → revisar → archivar → informe. */
export function ImportarCitasPage() {
  const [paso, setPaso] = useState<'pegar' | 'revisar' | 'informe'>('pegar');
  const [texto, setTexto] = useState('');
  const [libroDefecto, setLibroDefecto] = useState<Libro | null>(null);
  const [idioma, setIdioma] = useState('es');
  const [bloques, setBloques] = useState<BloqueImportado[]>([]);
  const [informe, setInforme] = useState<Informe | null>(null);

  return (
    <main className="mx-auto max-w-content px-screen pb-6">
      <PageHeader title="Importar citas" back="/citas" backLabel="Citas" />
      {paso === 'pegar' && (
        <Pegar
          texto={texto}
          setTexto={setTexto}
          libroDefecto={libroDefecto}
          setLibroDefecto={setLibroDefecto}
          idioma={idioma}
          setIdioma={setIdioma}
          onContinuar={() => {
            setBloques(parsearImportacion(texto, { libroPorDefecto: libroDefecto?.titulo }));
            setPaso('revisar');
          }}
        />
      )}
      {paso === 'revisar' && (
        <Revisar
          bloques={bloques}
          setBloques={setBloques}
          idioma={idioma}
          onVolver={() => setPaso('pegar')}
          onTerminar={(i) => {
            setInforme(i);
            setPaso('informe');
          }}
        />
      )}
      {paso === 'informe' && informe && (
        <Paper seed="informe-importacion" className="mt-4 text-center">
          <Sparkle size={32} weight="light" aria-hidden="true" className="mx-auto text-laton-600" />
          <p role="status" className="mt-3 font-quote text-q-body text-tinta-900">
            Se archivaron {informe.archivadas} · {informe.omitidas} omitidas (duplicadas) ·{' '}
            {informe.conError} con error
          </p>
          <p className="mt-2 text-body-sm text-sepia-700">
            Las estrellas las van a etiquetar en silencio.
          </p>
          <div className="mt-5 flex flex-col gap-3">
            <Link
              to="/citas"
              className="inline-flex min-h-12 items-center justify-center rounded-control bg-laton-400 px-5 text-label text-noche-900"
            >
              Ir al cajón
            </Link>
            <Button
              variant="secondary"
              surface="paper"
              onClick={() => {
                setTexto('');
                setBloques([]);
                setInforme(null);
                setPaso('pegar');
              }}
            >
              Importar más
            </Button>
          </div>
        </Paper>
      )}
    </main>
  );
}

function Pegar({
  texto,
  setTexto,
  libroDefecto,
  setLibroDefecto,
  idioma,
  setIdioma,
  onContinuar,
}: {
  texto: string;
  setTexto: (t: string) => void;
  libroDefecto: Libro | null;
  setLibroDefecto: (l: Libro) => void;
  idioma: string;
  setIdioma: (i: string) => void;
  onContinuar: () => void;
}) {
  const [intentado, setIntentado] = useState(false);
  const vacio = !texto.trim();
  const idiomaError = !IDIOMA_RE.test(idioma.trim()) ? 'Usá un código como es o en.' : undefined;
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setIntentado(true);
        if (!vacio && !idiomaError) onContinuar();
      }}
    >
      <Paper seed="importar-pegar" flat className="mt-2">
        <div className="flex flex-col gap-5">
          <PaperTextarea
            label="Pegá tus citas *"
            tone="quote"
            rows={8}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={EJEMPLO}
            hint="Una cita por bloque, separadas por una línea en blanco. La firma va al final con —, - o ~."
            error={intentado && vacio ? 'Pegá al menos una cita.' : undefined}
          />
          <LibroCombobox
            label="Libro por defecto"
            value={libroDefecto}
            onChange={setLibroDefecto}
            hint="Se usa en las citas que no tienen firma con libro."
          />
          <PaperInput
            label="Idioma"
            value={idioma}
            onChange={(e) => setIdioma(e.target.value)}
            error={idiomaError}
            hint="El de las citas pegadas. Nunca se traducen."
            maxLength={5}
            autoCapitalize="off"
          />
          <Button type="submit" block>
            Ver vista previa
          </Button>
        </div>
      </Paper>
    </form>
  );
}

function Revisar({
  bloques,
  setBloques,
  idioma,
  onVolver,
  onTerminar,
}: {
  bloques: BloqueImportado[];
  setBloques: (b: BloqueImportado[]) => void;
  idioma: string;
  onVolver: () => void;
  onTerminar: (informe: Informe) => void;
}) {
  const { data: libros = [], isPending: cargandoLibros } = useLibros();
  const importar = useImportarCitas();
  const [autores, setAutores] = useState<Record<string, string>>({});
  const [intentado, setIntentado] = useState(false);

  // Duplicados contra el cajón: mismo hash que calcula la DB.
  // (con debounce: se recalcula al dejar de editar, no en cada tecla).
  const textosClave = useDebounced(JSON.stringify(bloques.map((b) => b.texto)), 400);
  const { data: duplicadasEnCajon = new Set<string>() } = useQuery({
    queryKey: ['importar', 'hashes', textosClave],
    queryFn: async () => {
      const textos = JSON.parse(textosClave) as string[];
      const hashes = await Promise.all(textos.map((t) => hashTexto(t)));
      const existentes = await hashesExistentes([...new Set(hashes)]);
      return new Set(textos.filter((_t, i) => existentes.has(hashes[i]!)));
    },
    staleTime: Infinity,
    retry: false,
  });

  const filas = useMemo(
    () =>
      bloques.map((b) => {
        const libro = buscarLibroPorTitulo(b.libro, libros);
        const enCajon = duplicadasEnCajon.has(b.texto);
        const estado: Estado = b.errores.length
          ? 'error'
          : b.duplicadoDe !== null || enCajon
            ? 'duplicada'
            : libro
              ? 'ok'
              : 'nuevo';
        return { bloque: b, libro, estado, enCajon };
      }),
    [bloques, libros, duplicadasEnCajon],
  );

  const aImportar = filas.filter((f) => f.estado === 'ok' || f.estado === 'nuevo');
  const omitidas = filas.filter((f) => f.estado === 'duplicada').length;
  const conError = filas.filter((f) => f.estado === 'error').length;
  const librosNuevos = [
    ...new Map(
      aImportar
        .filter((f) => f.estado === 'nuevo')
        .map((f) => [normalizarTexto(f.bloque.libro!), f.bloque.libro!.trim()] as const),
    ).entries(),
  ].map(([clave, titulo]) => ({ clave, titulo }));
  const faltanAutores = librosNuevos.some((l) => !autores[l.clave]?.trim());

  const editar = (indice: number, cambios: Partial<BloqueImportado>) => {
    const editados = bloques.map((b) => {
      if (b.indice !== indice) return b;
      const nuevo = { ...b, ...cambios };
      return { ...nuevo, errores: validarBloque(nuevo) };
    });
    setBloques(marcarDuplicados(editados));
  };

  const confirmar = () => {
    setIntentado(true);
    if (faltanAutores || aImportar.length === 0 || importar.isPending) return;
    const plan: PlanImportacion = {
      idioma: idioma.trim(),
      librosNuevos: librosNuevos.map((l) => ({
        titulo: l.titulo,
        autor: autores[l.clave]!.trim(),
      })),
      filas: aImportar.map(({ bloque, libro }) => ({
        texto: bloque.texto,
        libroId: libro?.id ?? null,
        libroSagaId: libro?.saga_id ?? null,
        libroTitulo: bloque.libro!.trim(),
        personaje: bloque.personaje,
        pagina: bloque.pagina,
      })),
    };
    importar.mutate(plan, {
      onSuccess: (r) =>
        onTerminar({ archivadas: r.archivadas, omitidas: omitidas + r.duplicadas, conError }),
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <p className="text-body-sm text-bruma-300" aria-live="polite">
        {bloques.length} {bloques.length === 1 ? 'bloque' : 'bloques'} · {aImportar.length} para
        archivar · {omitidas} duplicadas · {conError} con error
        {cargandoLibros && ' · buscando libros…'}
      </p>

      {bloques.length === 0 && (
        <Paper seed="importar-vacio" className="text-center">
          <p className="font-quote text-q-body">No encontramos citas en lo que pegaste.</p>
        </Paper>
      )}

      <ol className="flex flex-col gap-4" aria-label="Vista previa">
        {filas.map(({ bloque, estado, enCajon }) => (
          <li key={bloque.indice}>
            <BloqueEditable
              bloque={bloque}
              estado={estado}
              enCajon={enCajon}
              onChange={(c) => editar(bloque.indice, c)}
            />
          </li>
        ))}
      </ol>

      {librosNuevos.length > 0 && (
        <Paper seed="importar-libros" flat>
          <h2 className="text-label text-tinta-700">Libros nuevos para la bitácora</h2>
          <p className="mb-3 text-body-sm text-sepia-700">
            Se crean como <em>por leer</em> al confirmar. Completá el autor de cada uno.
          </p>
          <ul className="flex flex-col gap-4">
            {librosNuevos.map((l) => (
              <li key={l.clave}>
                <PaperInput
                  label={`Autor de «${l.titulo}» *`}
                  value={autores[l.clave] ?? ''}
                  onChange={(e) => setAutores((a) => ({ ...a, [l.clave]: e.target.value }))}
                  error={intentado && !autores[l.clave]?.trim() ? 'Falta el autor.' : undefined}
                  maxLength={200}
                />
              </li>
            ))}
          </ul>
        </Paper>
      )}

      {importar.isError && (
        <p role="alert" className="text-body text-error-noche">
          {mensajeDeError(importar.error, 'cita')} No se archivó ninguna cita.
        </p>
      )}

      <div className="flex flex-col gap-3">
        <Button onClick={confirmar} disabled={aImportar.length === 0 || importar.isPending} block>
          {importar.isPending
            ? 'Archivando…'
            : librosNuevos.length
              ? `Archivar ${aImportar.length} y crear ${librosNuevos.length} ${librosNuevos.length === 1 ? 'libro' : 'libros'}`
              : `Archivar ${aImportar.length} ${aImportar.length === 1 ? 'cita' : 'citas'}`}
        </Button>
        <Button variant="tertiary" onClick={onVolver}>
          Volver a editar el texto
        </Button>
      </div>
    </div>
  );
}

const ESTADOS: Record<Estado, { texto: string; clase: string; Icono: typeof CheckCircle }> = {
  ok: { texto: 'Lista', clase: 'text-exito-papel', Icono: CheckCircle },
  nuevo: { texto: 'Libro nuevo', clase: 'text-laton-600', Icono: Sparkle },
  duplicada: { texto: 'Duplicada: se omite', clase: 'text-sepia-700', Icono: Copy },
  error: { texto: 'Con error', clase: 'text-error-papel', Icono: WarningCircle },
};

function BloqueEditable({
  bloque,
  estado,
  enCajon,
  onChange,
}: {
  bloque: BloqueImportado;
  estado: Estado;
  enCajon: boolean;
  onChange: (cambios: Partial<BloqueImportado>) => void;
}) {
  const { texto, clase, Icono } = ESTADOS[estado];
  return (
    <Paper
      seed={`bloque-${bloque.indice}`}
      flat
      role="group"
      aria-label={`Cita ${bloque.indice}: ${texto}`}
      className={cn(estado === 'duplicada' && 'opacity-70')}
    >
      <p className={cn('mb-3 flex items-center gap-2 text-label', clase)}>
        <Icono size={18} aria-hidden="true" />
        {bloque.indice}. {texto}
        {estado === 'duplicada' && (
          <span className="font-ui text-caption text-sepia-700">
            {enCajon ? '(ya está en tu cajón)' : `(repite la ${bloque.duplicadoDe})`}
          </span>
        )}
      </p>
      <div className="flex flex-col gap-3">
        <PaperTextarea
          label="Texto"
          tone="quote"
          rows={2}
          value={bloque.texto}
          onChange={(e) => onChange({ texto: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-3">
          <PaperInput
            label="Personaje"
            value={bloque.personaje ?? ''}
            placeholder="Narrador"
            onChange={(e) => onChange({ personaje: e.target.value || null })}
          />
          <PaperInput
            label="Página"
            value={bloque.pagina ?? ''}
            onChange={(e) => onChange({ pagina: e.target.value || null })}
          />
        </div>
        <PaperInput
          label="Libro"
          value={bloque.libro ?? ''}
          onChange={(e) => onChange({ libro: e.target.value || null, libroDeFirma: true })}
        />
        {bloque.errores.length > 0 && (
          <ul className="flex flex-col gap-1 text-body-sm text-error-papel">
            {bloque.errores.map((e) => (
              <li key={e} className="flex items-center gap-1">
                <WarningCircle size={16} aria-hidden="true" />
                {e}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Paper>
  );
}
