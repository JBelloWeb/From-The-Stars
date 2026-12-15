import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { args, fakeSupabase, metodo, type Llamada } from '@/test/fakeSupabase';
import { LibroPage } from './LibroPage';

const ref = vi.hoisted(() => ({ current: null as null | { client: object } }));
vi.mock('@/lib/supabase', () => ({
  supabase: new Proxy(
    {},
    { get: (_t, prop) => (ref.current!.client as Record<PropertyKey, unknown>)[prop] },
  ),
}));

type Lec = {
  id: string;
  libro_id: string;
  numero: number;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  precision_fecha: string;
  estado: string;
  reflexion: string | null;
  deleted_at: null;
};

const lectura = (o: Partial<Lec>): Lec => ({
  id: 'lec-1',
  libro_id: 'libro-1',
  numero: 1,
  fecha_inicio: '2026-03-03',
  fecha_fin: '2026-04-12',
  precision_fecha: 'dia',
  estado: 'terminada',
  reflexion: null,
  deleted_at: null,
  ...o,
});

function libro(o: Record<string, unknown> = {}) {
  return {
    id: 'libro-1',
    titulo: 'La sombra del viento',
    autor: 'Carlos Ruiz Zafón',
    saga_id: 'saga-1',
    orden_en_saga: 1,
    portada_url: null,
    estado: 'terminado',
    puntuacion: 4.5,
    reflexion_general: 'Un laberinto de libros.',
    formato: 'papel',
    idioma: 'es',
    sagas: { nombre: 'El cementerio de los libros olvidados' },
    lecturas: [lectura({ reflexion: 'Me atrapó desde la primera página.' })],
    ...o,
  };
}

let datosLibro = libro();

function resolver(l: Llamada) {
  if (l.tabla === 'libros' && metodo(l) === 'select') return { data: datosLibro, error: null };
  return { data: null, error: null };
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/libros/libro-1']}>
        <Routes>
          <Route path="/libros/:id" element={<LibroPage />} />
          <Route path="/citas/nueva" element={<p>Nueva cita</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

let fake: ReturnType<typeof fakeSupabase>;

beforeEach(() => {
  datosLibro = libro();
  fake = fakeSupabase(resolver);
  fake.rpc.mockImplementation(async (fn: string) =>
    fn === 'buscar_citas'
      ? {
          data: [
            {
              id: 'cita-1',
              texto: 'Los libros son espejos.',
              personaje_id: 'p-1',
              personaje_nombre: 'Julián',
              libro_id: 'libro-1',
              libro_titulo: 'La sombra del viento',
              idioma: 'es',
              favorita: false,
              categorias: [],
              total: 1,
            },
          ],
          error: null,
        }
      : { data: [], error: null },
  );
  ref.current = fake;
});

describe('LibroPage', () => {
  it('muestra la ficha: saga con orden, estrellas, lecturas con su reflexión y citas', async () => {
    renderPage();
    expect(
      await screen.findByRole('heading', { name: 'La sombra del viento' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /El cementerio de los libros olvidados, #1/ }),
    ).toHaveAttribute('href', '/sagas/saga-1');
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '4,5 de 5');
    expect(screen.getByText(/leído una vez/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '1.ª lectura: 3 mar – 12 abr 2026. Editar' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Me atrapó desde la primera página.')).toBeInTheDocument();
    expect(await screen.findByText(/Los libros son espejos/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nueva cita de este libro' })).toHaveAttribute(
      'href',
      '/citas/nueva?libro=libro-1',
    );
  });

  it('un libro terminado ofrece Releer, que crea una lectura nueva en curso', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Releer' }));
    await waitFor(() => {
      const ins = fake.llamadas.find((l) => l.tabla === 'lecturas' && metodo(l) === 'insert');
      expect(ins).toBeDefined();
      expect(args(ins!, 'insert')![0]).toMatchObject({ libro_id: 'libro-1', estado: 'en_curso' });
    });
  });

  it('por leer: estrellas deshabilitadas con motivo y botón Empezar a leer', async () => {
    datosLibro = libro({ estado: 'por_leer', puntuacion: null, lecturas: [] });
    renderPage();
    const slider = await screen.findByRole('slider');
    expect(slider).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('Puntuá cuando lo hayas leído.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Empezar a leer' })).toBeInTheDocument();
  });

  it('leyendo: "Lo terminé" abre la hoja para terminar, puntuar y reflexionar', async () => {
    datosLibro = libro({
      estado: 'leyendo',
      puntuacion: null,
      lecturas: [lectura({ estado: 'en_curso', fecha_fin: null })],
    });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Lo terminé' }));
    const hoja = await screen.findByRole('dialog', { name: 'Lo terminé' });
    expect(within(hoja).getByLabelText('Terminé')).not.toHaveValue('');
    expect(within(hoja).getByRole('slider')).toBeInTheDocument();
    await userEvent.type(within(hoja).getByLabelText(/Reflexión de esta lectura/), 'Qué final.');
    await userEvent.click(within(hoja).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => {
      const up = fake.llamadas.find((l) => l.tabla === 'lecturas' && metodo(l) === 'update');
      expect(up).toBeDefined();
      expect(args(up!, 'update')![0]).toMatchObject({
        estado: 'terminada',
        reflexion: 'Qué final.',
      });
    });
  });

  it('puntuar guarda una sola puntuación en el libro', async () => {
    renderPage();
    const slider = await screen.findByRole('slider');
    slider.focus();
    await userEvent.keyboard('{ArrowLeft}');
    await waitFor(() => {
      const up = fake.llamadas.find((l) => l.tabla === 'libros' && metodo(l) === 'update');
      expect(args(up!, 'update')![0]).toEqual({ puntuacion: 4 });
    });
  });
});
