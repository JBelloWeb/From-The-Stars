import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeSupabase, type Llamada } from '@/test/fakeSupabase';
import { _reiniciarReintento } from './api';
import { CitasPage } from './CitasPage';
import { useFiltrosCitas } from './filtros';
import { FILTROS_VACIOS, type CitaFila } from './tipos';

const ref = vi.hoisted(() => ({ current: null as null | { client: object } }));
vi.mock('@/lib/supabase', () => ({
  supabase: new Proxy(
    {},
    { get: (_t, prop) => (ref.current!.client as Record<PropertyKey, unknown>)[prop] },
  ),
}));

const fila = (id: string, cambios: Partial<CitaFila> = {}): CitaFila => ({
  id,
  texto: `Cita ${id}`,
  pagina: null,
  idioma: 'es',
  origen: 'usuario',
  favorita: false,
  excluir_de_cartas: false,
  pendiente_etiquetado: false,
  nota_personal: null,
  created_at: '2026-12-11T00:00:00Z',
  libro_id: 'l1',
  libro_titulo: 'Rayuela',
  libro_autor: 'Cortázar',
  saga_id: null,
  saga_nombre: null,
  personaje_id: null,
  personaje_nombre: 'La Maga',
  categorias: [{ id: 'k1', clave: 'amor', nombre: 'amor', grupo: 'vinculos', origen: 'ia' }],
  total: 1,
  ...cambios,
});

let fake: ReturnType<typeof fakeSupabase>;
let pendientes: { id: string }[] = [];

function resolver(l: Llamada) {
  if (l.tabla === 'categorias') {
    return { data: [{ id: 'k1', clave: 'amor', nombre: 'amor', grupo: 'vinculos' }], error: null };
  }
  if (l.tabla === 'citas') return { data: pendientes, error: null };
  return { data: [], error: null };
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <CitasPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  pendientes = [];
  fake = fakeSupabase(resolver);
  ref.current = fake;
  _reiniciarReintento();
  useFiltrosCitas.setState({ filtros: FILTROS_VACIOS, libroTitulo: null });
});

describe('CitasPage', () => {
  it('lista las citas con firma y total', async () => {
    fake.rpc.mockResolvedValue({
      data: [fila('a', { total: 2 }), fila('b', { total: 2 })],
      error: null,
    });
    renderPage();
    expect(await screen.findByText('Cita a')).toBeInTheDocument();
    expect(screen.getByText('2 citas')).toBeInTheDocument();
    expect(screen.getAllByText('— La Maga, Rayuela')).toHaveLength(2);
    expect(screen.getAllByRole('link', { name: /Cita/ })[0]).toHaveAttribute('href', '/citas/a');
  });

  it('vacío: invita a guardar la primera cita', async () => {
    renderPage();
    expect(await screen.findByText(/Todavía no guardaste citas/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Guardar mi primera cita' })).toHaveAttribute(
      'href',
      '/citas/nueva',
    );
  });

  it('el segmento cambia a la biblioteca de las estrellas', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Biblioteca de las estrellas' }));
    await waitFor(() =>
      expect(fake.rpc).toHaveBeenLastCalledWith(
        'buscar_citas',
        expect.objectContaining({ p_origen: 'base' }),
      ),
    );
    expect(
      await screen.findByText(/biblioteca de las estrellas todavía está vacía/),
    ).toBeInTheDocument();
  });

  it('busca con debounce y filtra por categoría (OR)', async () => {
    renderPage();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar en tus citas' }), 'corazon');
    await waitFor(() =>
      expect(fake.rpc).toHaveBeenLastCalledWith(
        'buscar_citas',
        expect.objectContaining({ p_q: 'corazon' }),
      ),
    );
    // Una sola búsqueda con el texto completo, no una por tecla.
    expect(fake.rpc.mock.calls.filter((c) => (c[1] as { p_q: string | null }).p_q).length).toBe(1);

    await userEvent.click(await screen.findByRole('button', { name: 'amor' }));
    await waitFor(() =>
      expect(fake.rpc).toHaveBeenLastCalledWith(
        'buscar_citas',
        expect.objectContaining({ p_categorias: ['k1'] }),
      ),
    );
  });

  it('error: mensaje en papel y reintento', async () => {
    fake.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'x' } });
    renderPage();
    expect(await screen.findByText(/El cajón no quiso abrirse/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Intentar de nuevo' })).toBeInTheDocument();
  });

  it('al abrir el cajón reintenta etiquetar las pendientes', async () => {
    pendientes = [{ id: 'p1' }];
    renderPage();
    await waitFor(() =>
      expect(fake.invoke).toHaveBeenCalledWith('asignar-categorias', {
        body: { cita_ids: ['p1'] },
      }),
    );
  });
});
