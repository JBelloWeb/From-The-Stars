import { describe, expect, it, vi } from 'vitest';
import {
  comprimirPortada,
  esPortadaSubida,
  esUrlImagenValida,
  refStorage,
  rutaStorage,
  type Lienzo,
} from './portada';

/** Lienzo falso: el peso depende del ancho y la calidad (como un codificador real). */
function lienzoFalso(anchoOriginal: number, { soportaWebp = true } = {}) {
  const llamadas: { ancho: number; tipo: string; calidad: number }[] = [];
  const lienzo: Lienzo = {
    anchoOriginal,
    cerrar: vi.fn(),
    codificar: (ancho, tipo, calidad) => {
      llamadas.push({ ancho, tipo, calidad });
      const real = tipo === 'image/webp' && !soportaWebp ? 'image/png' : tipo;
      const bytes = Math.round(ancho * ancho * 1.4 * calidad);
      return Promise.resolve(new Blob([new Uint8Array(bytes)], { type: real }));
    },
  };
  return { lienzo, llamadas, decodificar: () => Promise.resolve(lienzo) };
}

const foto = new Blob([new Uint8Array(5 * 1024 * 1024)], { type: 'image/jpeg' });

describe('comprimirPortada', () => {
  it('una foto de 5 MB queda en WebP de 600 px o menos y por debajo de 150 KB', async () => {
    const f = lienzoFalso(4000);
    const blob = await comprimirPortada(foto, { decodificar: f.decodificar });
    expect(blob.size).toBeLessThanOrEqual(150 * 1024);
    expect(blob.type).toBe('image/webp');
    expect(Math.max(...f.llamadas.map((l) => l.ancho))).toBe(600);
    expect(f.lienzo.cerrar).toHaveBeenCalled();
  });

  it('no agranda una imagen chica', async () => {
    const f = lienzoFalso(300);
    await comprimirPortada(foto, { decodificar: f.decodificar });
    expect(f.llamadas[0]!.ancho).toBe(300);
  });

  it('si el navegador no codifica WebP usa JPEG', async () => {
    const f = lienzoFalso(4000, { soportaWebp: false });
    const blob = await comprimirPortada(foto, { decodificar: f.decodificar });
    expect(blob.type).toBe('image/jpeg');
  });

  it('rechaza lo que no es imagen', async () => {
    await expect(comprimirPortada(new Blob(['x'], { type: 'text/plain' }))).rejects.toThrow(
      /no es una imagen/,
    );
  });
});

describe('referencias de portada', () => {
  it('distingue subidas de URLs', () => {
    const ref = refStorage('u/l.webp');
    expect(esPortadaSubida(ref)).toBe(true);
    expect(rutaStorage(ref)).toBe('u/l.webp');
    expect(esPortadaSubida('https://x.test/a.jpg')).toBe(false);
    expect(esPortadaSubida(null)).toBe(false);
  });
  it('solo acepta URLs http(s)', () => {
    expect(esUrlImagenValida('https://covers.openlibrary.org/b/id/1-L.jpg')).toBe(true);
    expect(esUrlImagenValida('javascript:alert(1)')).toBe(false);
    expect(esUrlImagenValida('data:image/png;base64,AAAA')).toBe(false);
    expect(esUrlImagenValida('no es url')).toBe(false);
  });
});
