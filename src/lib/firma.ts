export interface FirmaInput {
  personaje?: string | null;
  libro?: string | null;
}

export const FIRMA_ESTRELLAS = '— Desde las Estrellas';

const clean = (value: string | null | undefined): string =>
  (value ?? '').replace(/\s+/g, ' ').trim();

/**
 * Firma de una cita (regla de producto): `— Personaje, Libro`.
 * Si la cita no tiene personaje (narrador), `— Desde las Estrellas`.
 */
export function firma({ personaje, libro }: FirmaInput): string {
  const p = clean(personaje);
  if (!p) return FIRMA_ESTRELLAS;
  const l = clean(libro);
  return l ? `— ${p}, ${l}` : `— ${p}`;
}

/** Partes de la firma, para renderizar el libro en itálica. */
export function firmaPartes({ personaje, libro }: FirmaInput): {
  personaje: string | null;
  libro: string | null;
} {
  const p = clean(personaje);
  if (!p) return { personaje: null, libro: null };
  const l = clean(libro);
  return { personaje: p, libro: l || null };
}
