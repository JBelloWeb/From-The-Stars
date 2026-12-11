import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EntrarPage } from './EntrarPage';
import { entrar } from './entrar';

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
    functions: { invoke: vi.fn() },
  },
}));

vi.mock('./entrar', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./entrar')>()),
  entrar: vi.fn(),
}));

const entrarMock = vi.mocked(entrar);

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/entrar']}>
      <Routes>
        <Route path="/entrar" element={<EntrarPage />} />
        <Route path="/" element={<p>Escritorio</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function tipear(pin: string) {
  for (const d of pin) await userEvent.click(screen.getByRole('button', { name: d }));
}

describe('EntrarPage', () => {
  beforeEach(() => entrarMock.mockReset());

  it('llena los sellos y anuncia el progreso sin leer el valor', async () => {
    renderPage();
    await tipear('12');
    expect(screen.getByText('2 de 6 dígitos')).toBeInTheDocument();
    expect(screen.getByLabelText('PIN de 6 dígitos')).toHaveAttribute('inputmode', 'numeric');
    await userEvent.click(screen.getByRole('button', { name: 'Borrar' }));
    expect(screen.getByText('1 de 6 dígitos')).toBeInTheDocument();
  });

  it('PIN incorrecto: muestra intentos restantes y limpia', async () => {
    entrarMock.mockResolvedValue({ ok: false, motivo: 'pin_invalido', intentosRestantes: 2 });
    renderPage();
    await tipear('000000');
    expect(entrarMock).toHaveBeenCalledWith(expect.anything(), '000000');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El sello no reconoce ese PIN. Quedan 2 intentos.',
    );
    expect(screen.getByText('0 de 6 dígitos')).toBeInTheDocument();
  });

  it('bloqueado: deshabilita el teclado', async () => {
    entrarMock.mockResolvedValue({
      ok: false,
      motivo: 'bloqueado',
      hasta: new Date(Date.now() + 60_000),
    });
    renderPage();
    await tipear('111111');
    expect(await screen.findByRole('alert')).toHaveTextContent('El sello no cede.');
    expect(screen.getByRole('button', { name: '5' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('PIN correcto: navega al escritorio', async () => {
    entrarMock.mockResolvedValue({ ok: true });
    renderPage();
    await tipear('123456');
    expect(await screen.findByText('Escritorio')).toBeInTheDocument();
  });
});
