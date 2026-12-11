import { Chip } from '@/components/Chip';
import type { GrupoCategorias } from '../tipos';

export const MAX_CATEGORIAS = 5;

export interface CategoriasPickerProps {
  grupos: GrupoCategorias[];
  value: string[];
  onChange: (ids: string[]) => void;
  loading?: boolean;
}

/**
 * Categorías opcionales como chips por grupo. Si no se elige ninguna, no se sugiere nada:
 * las estrellas las asignan en silencio al guardar.
 */
export function CategoriasPicker({ grupos, value, onChange, loading }: CategoriasPickerProps) {
  const lleno = value.length >= MAX_CATEGORIAS;
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-label text-tinta-700">Categorías (opcional)</legend>
      <p className="text-body-sm text-sepia-700">
        Si no elegís ninguna, las estrellas las eligen por vos. Hasta {MAX_CATEGORIAS}.
      </p>
      {loading && <p className="text-body-sm text-sepia-700 italic">Abriendo el fichero…</p>}
      {grupos.map((g) => (
        <div key={g.grupo} role="group" aria-label={g.etiqueta} className="flex flex-col gap-1">
          <p aria-hidden="true" className="text-caption text-sepia-700 uppercase">
            {g.etiqueta}
          </p>
          <div className="flex flex-wrap gap-x-2">
            {g.categorias.map((c) => {
              const selected = value.includes(c.id);
              return (
                <Chip
                  key={c.id}
                  surface="paper"
                  selected={selected}
                  className={!selected && lleno ? 'opacity-40' : undefined}
                  onToggle={(on) => {
                    if (on && lleno) return;
                    onChange(on ? [...value, c.id] : value.filter((id) => id !== c.id));
                  }}
                >
                  {c.nombre}
                </Chip>
              );
            })}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
