import type { CitaFila } from '../tipos';

/** Marca sobre el papel de una cita que todavía no subió (docs/02_Diseno.md §5.5). */
export function EstadoSync({ pendiente }: Pick<CitaFila, 'pendiente'>) {
  if (!pendiente) return null;
  if (pendiente.error) {
    return (
      <p className="mt-3 text-body-sm text-error-papel">No se pudo subir: {pendiente.error}</p>
    );
  }
  return (
    <p className="mt-3 flex items-center gap-2 text-body-sm text-sepia-700">
      <span aria-hidden="true" className="size-2 rounded-full bg-bruma-300 ring-1 ring-sepia-500" />
      Pendiente de sincronizar
    </p>
  );
}
