/**
 * Portadas (§3.5): se suben redimensionadas en el cliente (600 px de ancho, WebP, < 150 KB) a un
 * bucket privado, o se usa una URL pegada. En `libros.portada_url` se guarda la URL externa tal
 * cual o `storage:<user_id>/<libro_id>.webp` para las subidas.
 */

export const PREFIJO_STORAGE = 'storage:';
export const BUCKET_PORTADAS = 'portadas';
export const ANCHO_PORTADA = 600;
export const PESO_MAX_PORTADA = 150 * 1024;

export function esPortadaSubida(ref: string | null | undefined): ref is string {
  return Boolean(ref?.startsWith(PREFIJO_STORAGE));
}

export function rutaStorage(ref: string): string {
  return ref.slice(PREFIJO_STORAGE.length);
}

export function refStorage(ruta: string): string {
  return `${PREFIJO_STORAGE}${ruta}`;
}

/** Solo http(s): nada de `javascript:` ni `data:` en una URL pegada. */
export function esUrlImagenValida(valor: string): boolean {
  const v = valor.trim();
  if (!v || v.length > 2000) return false;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

// ───────────────────────────── compresión ─────────────────────────────

export interface Lienzo {
  /** Dibuja la imagen al ancho pedido (manteniendo proporción) y la codifica. */
  codificar(ancho: number, tipo: string, calidad: number): Promise<Blob>;
  anchoOriginal: number;
  cerrar(): void;
}

export type Decodificador = (archivo: Blob) => Promise<Lienzo>;

const CALIDADES = [0.82, 0.72, 0.62, 0.52, 0.42];

/**
 * Busca la mejor calidad que entre en `pesoMax`; si ni la más baja entra, achica el ancho un 15 %
 * y vuelve a probar. Si el navegador no codifica WebP (Safari viejo devuelve PNG), usa JPEG.
 */
export async function comprimirPortada(
  archivo: Blob,
  {
    ancho = ANCHO_PORTADA,
    pesoMax = PESO_MAX_PORTADA,
    decodificar = decodificarConCanvas,
  }: { ancho?: number; pesoMax?: number; decodificar?: Decodificador } = {},
): Promise<Blob> {
  if (!archivo.type.startsWith('image/')) throw new Error('El archivo no es una imagen.');
  const lienzo = await decodificar(archivo);
  try {
    let w = Math.min(ancho, lienzo.anchoOriginal);
    let tipo = 'image/webp';
    for (let intento = 0; intento < 8; intento++) {
      for (const calidad of CALIDADES) {
        let blob = await lienzo.codificar(w, tipo, calidad);
        if (blob.type !== tipo && tipo === 'image/webp') {
          tipo = 'image/jpeg';
          blob = await lienzo.codificar(w, tipo, calidad);
        }
        if (blob.size <= pesoMax) return blob;
      }
      w = Math.max(120, Math.round(w * 0.85));
    }
    throw new Error('No se pudo achicar la portada lo suficiente.');
  } finally {
    lienzo.cerrar();
  }
}

/* v8 ignore start -- depende del canvas real del navegador; se cubre en e2e. */
async function decodificarConCanvas(archivo: Blob): Promise<Lienzo> {
  const bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  return {
    anchoOriginal: bitmap.width,
    cerrar: () => bitmap.close(),
    codificar: (ancho, tipo, calidad) => {
      const alto = Math.round((bitmap.height * ancho) / bitmap.width);
      const canvas = document.createElement('canvas');
      canvas.width = ancho;
      canvas.height = alto;
      const ctx = canvas.getContext('2d');
      if (!ctx) return Promise.reject(new Error('Sin canvas 2D.'));
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, ancho, alto);
      return new Promise((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('No se pudo codificar la imagen.'))),
          tipo,
          calidad,
        ),
      );
    },
  };
}
/* v8 ignore stop */
