import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { args, fakeSupabase, metodo, type Llamada } from '@/test/fakeSupabase';
import { LibroNuevoPage } from './LibroFormPage';

const ref = vi.hoisted(() => ({ current: null as null | { client: object } }));
vi.mock('@/lib/supabase', () => ({
  supabase: new Proxy(
    {},
    { get: (_t, prop) => (ref.current!.client as Record<PropertyKey, unknown>)[prop] },
  ),
}));

const ESTANTE = [
  {
    id: 'libro-9',
    titulo: 'Rayuela',
    autor: 'Julio Cortázar',
    saga_id: null,
    saga_nombre: null,
    orden_en_saga: null,
    portada_url: null,
    estado: 'terminado',
    puntuacion: null,
    formato: null,
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
    veces_leido: 1,
    ultima_lectura: null,
    inicio_en_curso: null,
    primera_lectura: null,
    citas: 0,
  },
];

function resolver(l: Llamada) {
  if (l.tabla === 'libros' && metodo(l) === 'insert')
    return { data: { id: 'nuevo-1' }, error: null };
  if (l.tabla === 'sagas') return { data: [], error: null };
  return { data: null, error: null };
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/libros/nuevo']}>
        <Routes>
          <Route path="/libros/nuevo" element={<LibroNuevoPage />} />
          <Route path="/libros/:id" element={<p>Ficha creada</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

let fake: ReturnType<typeof fakeSupabase>;
const inserts = (tabla: string) =>
  fake.llamadas.filter((l) => l.tabla === tabla && metodo(l) === 'insert');

beforeEach(() => {
  fake = fakeSupabase(resolver);
  fake.rpc.mockImplementation(async (fn: string) => ({
    data: fn === 'listar_bitacora' ? ESTANTE : [],
    error: null,
  }));
  ref.current = fake;
});

describe('LibroNuevoPage', () => {
  it('pide el título', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Falta el título.')).toBeInTheDocument();
    expect(inserts('libros')).toHaveLength(0);
  });

  it('se crea solo con el título y queda por leer, sin lecturas', async () => {
    renderPage();
    await userEvent.type(screen.getByLabelText('Título', { exact: true }), 'Ficciones');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Ficha creada')).toBeInTheDocument();
    expect(args(inserts('libros')[0]!, 'insert')![0]).toMatchObject({
      titulo: 'Ficciones',
      autor: null,
      estado: 'por_leer',
      saga_id: null,
    });
    expect(inserts('lecturas')).toHaveLength(0);
  });

  it('si se elige "Terminado" con solo el año, crea la lectura terminada', async () => {
    renderPage();
    await userEvent.type(screen.getByLabelText('Título', { exact: true }), 'El Aleph');
    await userEvent.click(screen.getByRole('button', { name: 'Terminado' }));
    await userEvent.click(screen.getByRole('button', { name: 'Solo año' }));
    await userEvent.type(screen.getByLabelText('Terminé'), '2012');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(inserts('lecturas')).toHaveLength(1));
    expect(args(inserts('lecturas')[0]!, 'insert')![0]).toMatchObject({
      libro_id: 'nuevo-1',
      estado: 'terminada',
      fecha_inicio: null,
      fecha_fin: '2012-01-01',
      precision_fecha: 'anio',
    });
  });

  it('no deja una fecha de fin anterior a la de inicio', async () => {
    renderPage();
    await userEvent.type(screen.getByLabelText('Título', { exact: true }), 'El Aleph');
    await userEvent.click(screen.getByRole('button', { name: 'Terminado' }));
    await userEvent.click(screen.getByRole('button', { name: 'Solo año' }));
    await userEvent.type(screen.getByLabelText('Empecé'), '2015');
    await userEvent.type(screen.getByLabelText('Terminé'), '2012');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText(/Termina antes de empezar/)).toBeInTheDocument();
    expect(inserts('libros')).toHaveLength(0);
  });

  it('avisa si el libro ya está en la estantería, y se puede guardar igual', async () => {
    renderPage();
    await userEvent.type(screen.getByLabelText('Título', { exact: true }), 'rayuela');
    await userEvent.type(screen.getByLabelText('Autor'), 'Julio Cortazar');
    await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('listar_bitacora'));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya está en tu estantería');
    expect(inserts('libros')).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(inserts('libros')).toHaveLength(1));
  });
});
