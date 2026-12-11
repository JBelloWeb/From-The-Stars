import { useState } from 'react';
import { Combobox } from '@/components/Combobox';
import { normalizarTexto } from '../importar';
import { mensajeDeError } from '../api';
import { useCrearPersonaje, usePersonajes } from '../hooks';
import type { Libro } from '../tipos';

export const NARRADOR_ID = '__narrador__';
export const NARRADOR_LABEL = 'Narrador — firma Desde las Estrellas';

export interface PersonajeElegido {
  id: string;
  nombre: string;
}

export interface PersonajeComboboxProps {
  libro: Pick<Libro, 'id' | 'saga_id'> | null;
  /** null = narrador. */
  value: PersonajeElegido | null;
  onChange: (personaje: PersonajeElegido | null) => void;
}

/** Personajes del libro o su saga; "Narrador" deja la cita sin personaje. */
export function PersonajeCombobox({ libro, value, onChange }: PersonajeComboboxProps) {
  const [query, setQuery] = useState('');
  const { data: personajes = [], isFetching } = usePersonajes(libro);
  const crear = useCrearPersonaje();

  const q = normalizarTexto(query);
  const filtrados = personajes.filter((p) => !q || normalizarTexto(p.nombre).includes(q));
  const options = [
    ...(!q || normalizarTexto(NARRADOR_LABEL).includes(q)
      ? [{ id: NARRADOR_ID, label: NARRADOR_LABEL }]
      : []),
    ...filtrados.map((p) => ({ id: p.id, label: p.nombre })),
  ];

  return (
    <Combobox
      label="Personaje"
      selectedLabel={value ? value.nombre : NARRADOR_LABEL}
      query={query}
      onQueryChange={setQuery}
      options={options}
      loading={isFetching}
      onSelect={(o) => onChange(o.id === NARRADOR_ID ? null : { id: o.id, nombre: o.label })}
      onCreate={
        libro
          ? (nombre) => crear.mutate({ nombre, libro }, { onSuccess: (p) => onChange(p) })
          : undefined
      }
      createLabel={(q) => `Agregar «${q}» como personaje`}
      placeholder={libro ? 'Buscar o agregar personaje' : 'Primero elegí el libro'}
      emptyText={libro ? 'Escribí un nombre para agregarlo.' : 'Primero elegí el libro.'}
      hint={libro?.saga_id ? 'Los personajes de la saga sirven para todos sus libros.' : undefined}
      error={crear.isError ? mensajeDeError(crear.error) : undefined}
    />
  );
}
