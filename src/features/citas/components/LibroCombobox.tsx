import { useId, useState } from 'react';
import { Button } from '@/components/Button';
import { Combobox } from '@/components/Combobox';
import { PaperInput } from '@/components/PaperInput';
import { mensajeDeError } from '../api';
import { useBuscarLibros, useCrearLibro, useSagas } from '../hooks';
import type { Libro } from '../tipos';

export interface LibroComboboxProps {
  value: Libro | null;
  onChange: (libro: Libro) => void;
  label?: string;
  error?: string;
  required?: boolean;
  onBlur?: () => void;
  hint?: string;
}

/** Combobox de libros de la bitácora con alta inline (título y autor obligatorios, saga opcional). */
export function LibroCombobox({
  value,
  onChange,
  label = 'Libro',
  error,
  required,
  onBlur,
  hint,
}: LibroComboboxProps) {
  const [query, setQuery] = useState('');
  const [creando, setCreando] = useState<{ titulo: string } | null>(null);
  const { data: libros = [], isFetching } = useBuscarLibros(query);

  return (
    <div className="flex flex-col gap-3">
      <Combobox
        label={required ? `${label} *` : label}
        required={required}
        selectedLabel={value ? value.titulo : null}
        query={query}
        onQueryChange={setQuery}
        options={libros.map((l) => ({
          id: l.id,
          label: l.titulo,
          hint: [l.autor, l.saga_nombre].filter(Boolean).join(' · ') || undefined,
        }))}
        onSelect={(o) => {
          const libro = libros.find((l) => l.id === o.id);
          if (libro) onChange(libro);
        }}
        onCreate={(titulo) => setCreando({ titulo })}
        createLabel={(q) => `Crear «${q}» en la bitácora`}
        placeholder="Buscar o crear libro"
        loading={isFetching}
        emptyText="Escribí el título para buscarlo o crearlo."
        error={error}
        hint={hint}
        onBlur={onBlur}
      />
      {creando && (
        <NuevoLibroForm
          tituloInicial={creando.titulo}
          onCancel={() => setCreando(null)}
          onCreated={(libro) => {
            setCreando(null);
            onChange(libro);
          }}
        />
      )}
    </div>
  );
}

function NuevoLibroForm({
  tituloInicial,
  onCancel,
  onCreated,
}: {
  tituloInicial: string;
  onCancel: () => void;
  onCreated: (libro: Libro) => void;
}) {
  const [titulo, setTitulo] = useState(tituloInicial);
  const [autor, setAutor] = useState('');
  const [saga, setSaga] = useState('');
  const [intentado, setIntentado] = useState(false);
  const crear = useCrearLibro();
  const { data: sagas = [] } = useSagas();
  const sagasId = useId();
  const tituloError = intentado && !titulo.trim() ? 'Falta el título.' : undefined;
  const autorError = intentado && !autor.trim() ? 'Falta el autor.' : undefined;

  const enviar = () => {
    setIntentado(true);
    if (!titulo.trim() || !autor.trim()) return;
    crear.mutate({ titulo, autor, saga: saga || null }, { onSuccess: (libro) => onCreated(libro) });
  };

  return (
    <div
      role="group"
      aria-label="Nuevo libro para la bitácora"
      className="flex flex-col gap-3 rounded-field border border-dashed border-sepia-500 p-3"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
          e.preventDefault();
          enviar();
        }
      }}
    >
      <p className="text-body-sm text-sepia-700">
        Queda en la bitácora como <em>por leer</em>.
      </p>
      <PaperInput
        label="Título *"
        value={titulo}
        onChange={(e) => setTitulo(e.target.value)}
        error={tituloError}
        maxLength={300}
        autoFocus
      />
      <PaperInput
        label="Autor *"
        value={autor}
        onChange={(e) => setAutor(e.target.value)}
        error={autorError}
        maxLength={200}
      />
      <PaperInput
        label="Saga (opcional)"
        value={saga}
        onChange={(e) => setSaga(e.target.value)}
        list={sagasId}
        maxLength={300}
      />
      <datalist id={sagasId}>
        {sagas.map((s) => (
          <option key={s.id} value={s.nombre} />
        ))}
      </datalist>
      {crear.isError && (
        <p role="alert" className="text-body-sm text-error-papel">
          {mensajeDeError(crear.error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          surface="paper"
          compact
          onClick={enviar}
          disabled={crear.isPending}
        >
          {crear.isPending ? 'Creando…' : 'Crear libro'}
        </Button>
        <Button variant="tertiary" surface="paper" compact onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
