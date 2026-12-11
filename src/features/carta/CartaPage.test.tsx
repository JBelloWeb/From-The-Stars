import { FunctionsHttpError } from '@supabase/supabase-js';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { args, fakeSupabase, metodo } from '@/test/fakeSupabase';
import { MAX_CARACTERES, type CitaRespuesta } from './api';
import { CartaPage, MENSAJE_ERROR, MENSAJE_SIN_CITAS } from './CartaPage';
import { MENSAJE_SIN_CIELO } from './EscribirCarta';
import { MIN_ESPERA_MS, RITUAL_MS, TARDANZA_MS, TOPE_MS } from './useCarta';

const ref = vi.hoisted(() => ({ current: null as null | { client: object } }));
vi.mock('@/lib/supabase', () => ({
  supabase: new Proxy(
    {},
    { get: (_t, prop) => (ref.current!.client as Record<PropertyKey, unknown>)[prop] },
  ),
}));

const CARTA = 'Hoy extraño a alguien que ya no está';

const cita: CitaRespuesta = {
  id: 'c1',
  texto: 'No todas las estrellas se apagan cuando dejamos de mirarlas.',
  idioma: 'es',
  libro_titulo: 'Una corte de niebla y furia',
  personaje_nombre: 'Rhysand',
  favorita: false,
  origen: 'base',
};

type Invoke = ReturnType<typeof fakeSupabase>['invoke'];
let fake: ReturnType<typeof fakeSupabase>;

const responder = (data: unknown, error: unknown = null) =>
  (fake.invoke as Invoke).mockImplementation(async () => ({ data, error }));

function diferido() {
  let resolver!: (v: { data: unknown; error: unknown }) => void;
  const promesa = new Promise<{ data: unknown; error: unknown }>((r) => (resolver = r));
  (fake.invoke as Invoke).mockImplementation(() => promesa);
  return resolver;
}

function renderCarta() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: '/carta', element: <CartaPage /> },
      { path: '/', element: <p>Escritorio</p> },
      { path: '/citas/nueva', element: <p>Nueva cita</p> },
    ],
    { initialEntries: ['/carta'] },
  );
  render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { qc, router };
}

const papel = () => screen.getByLabelText('Tu carta') as HTMLTextAreaElement;
const sello = () => screen.getByRole('button', { name: 'Enviar a las estrellas' });
const escribir = (t: string) => fireEvent.change(papel(), { target: { value: t } });
const avanzar = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const anuncio = () =>
  screen.getAllByRole('status').find((el) => el.getAttribute('aria-live') === 'polite')!;

function simularConexion(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  });
}

beforeEach(() => {
  fake = fakeSupabase();
  ref.current = fake;
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  // TanStack Query guarda el último evento de conexión: dejarlo en línea para el próximo test.
  window.dispatchEvent(new Event('online'));
});

describe('CartaPage: escribir', () => {
  it('el sello queda deshabilitado con menos de 3 caracteres', () => {
    renderCarta();
    escribir('  ab ');
    expect(sello()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(sello());
    expect(fake.invoke).not.toHaveBeenCalled();
    escribir('abc');
    expect(sello()).not.toHaveAttribute('aria-disabled');
  });

  it('el contador aparece desde el 80 % y lo que se pega de más se trunca con aviso', () => {
    renderCarta();
    escribir('a'.repeat(100));
    expect(screen.queryByText(`100/${MAX_CARACTERES}`)).not.toBeInTheDocument();
    escribir('a'.repeat(820));
    expect(screen.getByText(`820/${MAX_CARACTERES}`)).toBeInTheDocument();
    escribir('b'.repeat(1200));
    expect(papel().value).toHaveLength(MAX_CARACTERES);
    expect(screen.getByText('El papel no alcanza para más.')).toBeInTheDocument();
  });

  it('sin conexión: envío deshabilitado, aviso y el texto se conserva', () => {
    renderCarta();
    escribir(CARTA);
    simularConexion(false);
    expect(screen.getByText(MENSAJE_SIN_CIELO)).toBeInTheDocument();
    expect(sello()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(sello());
    expect(fake.invoke).not.toHaveBeenCalled();
    expect(papel().value).toBe(CARTA);
    simularConexion(true);
    expect(sello()).not.toHaveAttribute('aria-disabled');
  });
});

describe('CartaPage: envío y respuesta', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('espera el ritual aunque el servidor conteste antes, escribe la cita y la anuncia una vez', async () => {
    responder({ cita, metodo: 'respaldo' });
    renderCarta();
    escribir(CARTA);
    fireEvent.click(sello());
    fireEvent.click(sello()); // doble toque: un solo envío

    expect(fake.invoke).toHaveBeenCalledTimes(1);
    expect(fake.invoke).toHaveBeenCalledWith(
      'carta',
      expect.objectContaining({ body: { texto: CARTA } }),
    );
    expect(anuncio()).toHaveTextContent('Enviando carta.');

    await avanzar(MIN_ESPERA_MS);
    expect(screen.queryByRole('group', { name: 'Respuesta de las estrellas' })).toBeNull();

    await avanzar(RITUAL_MS - MIN_ESPERA_MS);
    const respuesta = screen.getByRole('group', { name: 'Respuesta de las estrellas' });
    expect(respuesta).toHaveFocus();
    // Mientras la tinta escribe, nada se anuncia ni hay acciones.
    expect(anuncio()).toBeEmptyDOMElement();
    expect(screen.queryByRole('button', { name: 'Escribir otra' })).toBeNull();

    await avanzar(4500);
    expect(anuncio()).toHaveTextContent(
      `Respuesta recibida. ${cita.texto} — Rhysand, ${cita.libro_titulo}`,
    );
    expect(screen.getByRole('button', { name: 'Guardar como favorita' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    // El método nunca se muestra, ni texto explicativo.
    expect(document.body.textContent).not.toMatch(/respaldo|palabras clave|\bia\b/i);
    // La carta ya no está en ningún lado del DOM.
    expect(screen.queryByLabelText('Tu carta')).toBeNull();
    expect(document.body.innerHTML).not.toContain(CARTA);

    fireEvent.click(screen.getByRole('button', { name: 'Escribir otra' }));
    expect(papel().value).toBe('');
    expect(papel()).toHaveFocus();
  });

  it('narrador: firma "— Desde las Estrellas"; tocar el papel completa la escritura', async () => {
    responder({ cita: { ...cita, personaje_nombre: null }, metodo: 'ia' });
    renderCarta();
    escribir(CARTA);
    fireEvent.click(sello());
    await avanzar(RITUAL_MS);
    fireEvent.click(screen.getByRole('group', { name: 'Respuesta de las estrellas' }));
    expect(anuncio()).toHaveTextContent('— Desde las Estrellas');
    expect(screen.getByRole('button', { name: 'Escribir otra' })).toBeInTheDocument();
  });

  it('si tarda: el cielo lee, después "tardan", y al llegar se muestra', async () => {
    const resolver = diferido();
    renderCarta();
    escribir(CARTA);
    fireEvent.click(sello());

    await avanzar(RITUAL_MS);
    expect(screen.getByText('Las estrellas están leyendo…')).toBeInTheDocument();
    expect(anuncio()).toHaveTextContent('Las estrellas están leyendo.');

    await avanzar(TARDANZA_MS - RITUAL_MS);
    expect(screen.getByText('Las estrellas tardan esta noche…')).toBeInTheDocument();

    await act(async () => resolver({ data: { cita, metodo: 'ia' }, error: null }));
    expect(screen.getByRole('group', { name: 'Respuesta de las estrellas' })).toBeInTheDocument();
  });

  it('tope de 15 s: silencio, y reintentar manda el mismo texto (sigue en memoria)', async () => {
    diferido();
    renderCarta();
    escribir(CARTA);
    fireEvent.click(sello());
    await avanzar(TOPE_MS);
    expect(screen.getByText(MENSAJE_ERROR, { selector: 'p' })).toBeInTheDocument();
    const reintentar = screen.getByRole('button', { name: 'Volver a intentar' });
    expect(reintentar).toHaveFocus();

    responder({ cita, metodo: 'ia' });
    fireEvent.click(reintentar);
    expect(fake.invoke).toHaveBeenCalledTimes(2);
    expect(fake.invoke).toHaveBeenLastCalledWith(
      'carta',
      expect.objectContaining({ body: { texto: CARTA } }),
    );
    await avanzar(RITUAL_MS);
    expect(screen.getByRole('group', { name: 'Respuesta de las estrellas' })).toBeInTheDocument();
  });

  it('error del servidor: "Volver al papel" devuelve el texto', async () => {
    responder(
      null,
      new FunctionsHttpError(new Response(JSON.stringify({ error: 'x' }), { status: 500 })),
    );
    renderCarta();
    escribir(CARTA);
    fireEvent.click(sello());
    await avanzar(RITUAL_MS);
    expect(screen.getByText(MENSAJE_ERROR, { selector: 'p' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Volver al papel' }));
    expect(papel().value).toBe(CARTA);
  });

  it('sin_citas: papel con el acceso al alta de citas y la carta descartada', async () => {
    responder(
      null,
      new FunctionsHttpError(new Response(JSON.stringify({ error: 'sin_citas' }), { status: 404 })),
    );
    const { router } = renderCarta();
    escribir(CARTA);
    fireEvent.click(sello());
    await avanzar(RITUAL_MS);
    expect(screen.getByText(MENSAJE_SIN_CITAS, { selector: 'p' })).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain(CARTA);
    fireEvent.click(screen.getByRole('link', { name: 'Guardar una cita' }));
    await avanzar(0);
    expect(router.state.location.pathname).toBe('/citas/nueva');
  });

  it('se corta la conexión durante el envío: el texto vuelve al papel con el aviso', async () => {
    diferido();
    renderCarta();
    escribir(CARTA);
    fireEvent.click(sello());
    await avanzar(500);
    simularConexion(false);
    expect(papel().value).toBe(CARTA);
    expect(screen.getByText(MENSAJE_SIN_CIELO)).toBeInTheDocument();
    const signal = ((fake.invoke as Invoke).mock.calls[0]![1] as { signal: AbortSignal }).signal;
    expect(signal.aborted).toBe(true);
  });

  it('favorita: marca la cita e invalida las consultas de citas', async () => {
    responder({ cita, metodo: 'ia' });
    const { qc } = renderCarta();
    const invalidar = vi.spyOn(qc, 'invalidateQueries');
    escribir(CARTA);
    fireEvent.click(sello());
    await avanzar(RITUAL_MS);
    await avanzar(4500);

    const estrella = screen.getByRole('button', { name: 'Guardar como favorita' });
    fireEvent.click(estrella);
    expect(estrella).toHaveAttribute('aria-pressed', 'true');
    await avanzar(50);

    const update = fake.llamadas.find((l) => l.tabla === 'citas' && metodo(l) === 'update')!;
    expect(args(update, 'update')).toEqual([{ favorita: true }]);
    expect(args(update, 'eq')).toEqual(['id', 'c1']);
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['citas'] });
  });

  it('"Dejar que se desvanezca" vuelve al escritorio', async () => {
    responder({ cita, metodo: 'ia' });
    const { router } = renderCarta();
    escribir(CARTA);
    fireEvent.click(sello());
    await avanzar(RITUAL_MS);
    await avanzar(4500);
    fireEvent.click(screen.getByRole('button', { name: 'Dejar que se desvanezca' }));
    await avanzar(900);
    expect(router.state.location.pathname).toBe('/');
  });

  it('reduced motion: respuesta a los 1,5 s, completa y anunciada de inmediato', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query.includes('reduce'),
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
    responder({ cita, metodo: 'ia' });
    renderCarta();
    escribir(CARTA);
    fireEvent.click(sello());
    await avanzar(200);
    expect(screen.getByText('Enviada.')).toBeInTheDocument();
    await avanzar(MIN_ESPERA_MS - 200);
    expect(anuncio()).toHaveTextContent(cita.texto);
    expect(screen.getByRole('button', { name: 'Escribir otra' })).toBeInTheDocument();
  });
});

describe('CartaPage: la carta no se persiste', () => {
  it('ni storage, ni cache de TanStack Query, ni URL, ni consola', async () => {
    vi.useFakeTimers();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const consola = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    responder({ cita, metodo: 'ia' });
    const { qc, router } = renderCarta();

    escribir(CARTA);
    fireEvent.click(sello());
    await avanzar(RITUAL_MS);
    await avanzar(4500);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar como favorita' }));
    await avanzar(0);

    const contiene = (v: unknown) => JSON.stringify(v ?? null).includes(CARTA);
    expect(setItem.mock.calls.some((c) => contiene(c))).toBe(false);
    for (const s of [localStorage, sessionStorage]) {
      for (let i = 0; i < s.length; i++) expect(s.getItem(s.key(i)!) ?? '').not.toContain(CARTA);
    }
    const queries = qc
      .getQueryCache()
      .getAll()
      .map((q) => [q.queryKey, q.state.data]);
    const mutaciones = qc
      .getMutationCache()
      .getAll()
      .map((m) => [m.state.variables, m.state.data]);
    expect(contiene(queries)).toBe(false);
    expect(contiene(mutaciones)).toBe(false);
    expect(
      contiene([router.state.location, router.state.historyAction, window.location.href]),
    ).toBe(false);
    for (const spy of consola) expect(spy.mock.calls.some((c) => contiene(c))).toBe(false);
    // Confirmado el envío, el texto ya no existe en la pantalla.
    expect(document.body.innerHTML).not.toContain(CARTA);
  });
});

describe('CartaPage: volver', () => {
  it('con texto pide confirmación; "Dejar la carta" vuelve al escritorio', async () => {
    const { router } = renderCarta();
    escribir(CARTA);
    fireEvent.click(screen.getByRole('link', { name: 'Volver al escritorio' }));
    await screen.findByRole('dialog', { name: '¿Dejar la carta?' });
    expect(router.state.location.pathname).toBe('/carta');
    fireEvent.click(screen.getByRole('button', { name: 'Seguir escribiendo' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/carta'));
    expect(papel().value).toBe(CARTA);

    fireEvent.click(screen.getByRole('link', { name: 'Volver al escritorio' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Dejar la carta' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('sin texto vuelve directo', async () => {
    const { router } = renderCarta();
    fireEvent.click(screen.getByRole('link', { name: 'Volver al escritorio' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });
});
