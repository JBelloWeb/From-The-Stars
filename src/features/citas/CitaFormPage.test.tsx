import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { args, fakeSupabase, metodo, type Llamada } from '@/test/fakeSupabase';
import { CitaNuevaPage } from './CitaFormPage';

// El módulo real de supabase se reemplaza por un cliente falso que cada test configura.
const ref = vi.hoisted(() => ({ current: null as null | { client: object } }));
vi.mock('@/lib/supabase', () => ({
  supabase: new Proxy(
    {},
    { get: (_t, prop) => (ref.current!.client as Record<PropertyKey, unknown>)[prop] },
  ),
}));

const LIBRO = {
  id: 'libro-1',
  titulo: 'Una corte de rosas y espinas',
  autor: 'Sarah J. Maas',
  saga_id: null,
  origen: 'usuario',
  sagas: null,
};

function resolver(l: Llamada) {
  if (l.tabla === 'categorias') {
    return {
      data: [
        { id: 'cat-consuelo', clave: 'consuelo', nombre: 'consuelo', grupo: 'tono' },
        { id: 'cat-tristeza', clave: 'tristeza', nombre: 'tristeza', grupo: 'emociones_dificiles' },
      ],
      error: null,
    };
  }
  if (l.tabla === 'libros') return { data: [LIBRO], error: null };
  if (l.tabla === 'personajes') return { data: [], error: null };
  if (l.tabla === 'citas' && metodo(l) === 'insert') return { data: { id: 'cita-1' }, error: null };
  return { data: null, error: null };
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/citas/nueva']}>
        <Routes>
          <Route path="/citas/nueva" element={<CitaNuevaPage />} />
          <Route path="/citas" element={<p>Listado</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function completarTextoYLibro() {
  await userEvent.type(
    screen.getByLabelText('Cita', { exact: true }),
    'No dejes que el miedo decida.',
  );
  await userEvent.click(screen.getByRole('combobox', { name: 'Libro' }));
  await userEvent.click(await screen.findByRole('option', { name: /Una corte de rosas/ }));
}

let fake: ReturnType<typeof fakeSupabase>;

beforeEach(() => {
  fake = fakeSupabase(resolver);
  ref.current = fake;
});

describe('CitaNuevaPage', () => {
  it('valida los obligatorios al guardar', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Falta la cita.')).toBeInTheDocument();
    expect(screen.getByText('Elegí o creá el libro.')).toBeInTheDocument();
    expect(screen.getByLabelText('Cita', { exact: true })).toHaveAttribute('aria-invalid', 'true');
    expect(fake.llamadas.some((l) => metodo(l) === 'insert')).toBe(false);
  });

  it('sin categorías: guarda, no muestra sugerencias y la IA etiqueta en segundo plano', async () => {
    renderPage();
    await completarTextoYLibro();
    // Firma del narrador por defecto.
    expect(screen.getByTestId('firma-preview')).toHaveAttribute(
      'data-firma',
      '— Desde las Estrellas',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Listado')).toBeInTheDocument();
    const insert = fake.llamadas.find((l) => l.tabla === 'citas' && metodo(l) === 'insert')!;
    expect(args(insert, 'insert')![0]).toMatchObject({
      texto: 'No dejes que el miedo decida.',
      libro_id: 'libro-1',
      idioma: 'es',
      pendiente_etiquetado: true,
    });
    await waitFor(() =>
      expect(fake.invoke).toHaveBeenCalledWith('asignar-categorias', {
        body: { cita_ids: ['cita-1'] },
      }),
    );
    expect(screen.queryByText(/suger/i)).toBeNull();
  });

  it('con categorías elegidas: no llama a la IA', async () => {
    renderPage();
    await completarTextoYLibro();
    const tono = await screen.findByRole('group', { name: 'Tono' });
    await userEvent.click(within(tono).getByRole('button', { name: 'consuelo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Listado')).toBeInTheDocument();
    const cc = fake.llamadas.find((l) => l.tabla === 'cita_categorias')!;
    expect(args(cc, 'upsert')![0]).toEqual([
      { cita_id: 'cita-1', categoria_id: 'cat-consuelo', origen: 'usuario' },
    ]);
    expect(fake.invoke).not.toHaveBeenCalled();
  });

  it('duplicada: muestra el mensaje en clave del cajón', async () => {
    fake = fakeSupabase((l) =>
      l.tabla === 'citas' && metodo(l) === 'insert'
        ? { data: null, error: { code: '23505', message: 'dup', details: '', hint: '' } }
        : resolver(l),
    );
    ref.current = fake;
    renderPage();
    await completarTextoYLibro();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Esta cita ya está en tu cajón.');
  });
});
