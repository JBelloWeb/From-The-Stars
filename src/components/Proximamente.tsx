import { Feather } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { Paper } from './Paper';

/** Papel pequeño de "próximamente" en clave de la estética (estado vacío). */
export function Proximamente({ seed, children }: { seed: string; children: ReactNode }) {
  return (
    <Paper seed={seed} className="mx-auto mt-6 max-w-sm">
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <Feather size={32} weight="light" className="text-laton-600" aria-hidden="true" />
        <div className="font-quote text-q-body text-tinta-900">{children}</div>
        <p aria-hidden="true" className="text-laton-600">
          —✦—
        </p>
        <p className="text-caption text-sepia-700 uppercase">Próximamente</p>
      </div>
    </Paper>
  );
}
