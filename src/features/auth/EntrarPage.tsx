import { WarningCircle, WifiSlash } from '@phosphor-icons/react';
import { motion, useAnimationControls, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { Candle } from '@/components/Candle';
import { Logo } from '@/components/Logo';
import { Paper } from '@/components/Paper';
import { StarrySky } from '@/components/StarrySky';
import { useOnline } from '@/lib/useOnline';
import { supabase } from '@/lib/supabase';
import { entrar, mensajeDeFallo } from './entrar';
import { PinKeypad } from './PinKeypad';
import { PinSeals } from './PinSeals';
import { useSession } from './useSession';

export const PIN_LENGTH = 6;

type Estado = { tipo: 'idle' } | { tipo: 'enviando' } | { tipo: 'error'; mensaje: string };

export function EntrarPage() {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const online = useOnline();
  const reduce = useReducedMotion();
  const shake = useAnimationControls();
  const inputRef = useRef<HTMLInputElement>(null);

  const [pin, setPin] = useState('');
  const [estado, setEstado] = useState<Estado>({ tipo: 'idle' });
  const [bloqueadoHasta, setBloqueadoHasta] = useState<Date | null>(null);
  const [inputFocused, setInputFocused] = useState(false);

  const from = (location.state as { from?: string } | null)?.from;
  const destino = from && from !== '/entrar' ? from : '/';

  // Desbloquear al vencer el plazo informado por el servidor.
  useEffect(() => {
    if (!bloqueadoHasta) return;
    const ms = bloqueadoHasta.getTime() - Date.now();
    const t = setTimeout(() => setBloqueadoHasta(null), Math.max(0, ms));
    return () => clearTimeout(t);
  }, [bloqueadoHasta]);

  const bloqueado = bloqueadoHasta !== null;
  const enviando = estado.tipo === 'enviando';
  const deshabilitado = bloqueado || enviando;

  const enviar = useCallback(
    async (valor: string) => {
      if (valor.length !== PIN_LENGTH || enviando || bloqueado) return;
      setEstado({ tipo: 'enviando' });
      const resultado = await entrar(supabase, valor);
      if (resultado.ok) {
        setPin('');
        navigate(destino, { replace: true });
        return;
      }
      setPin('');
      setEstado({ tipo: 'error', mensaje: mensajeDeFallo(resultado) });
      if (resultado.motivo === 'bloqueado') {
        setBloqueadoHasta(resultado.hasta ?? new Date(Date.now() + 15 * 60_000));
      }
      if (!reduce && resultado.motivo !== 'sin_conexion') {
        void shake.start({
          x: [0, -4, 4, -4, 4, -2, 0],
          transition: { duration: 0.3, ease: 'linear' },
        });
      }
    },
    [bloqueado, destino, enviando, navigate, reduce, shake],
  );

  const setValor = (next: string) => {
    const limpio = next.replace(/\D/g, '').slice(0, PIN_LENGTH);
    setPin(limpio);
    if (estado.tipo === 'error' && !bloqueado) setEstado({ tipo: 'idle' });
    if (limpio.length === PIN_LENGTH) void enviar(limpio);
  };

  if (!loading && session) return <Navigate to={destino} replace />;

  const errorId = 'pin-error';
  const statusId = 'pin-status';

  return (
    <main className="relative flex min-h-dvh flex-col items-center px-4 pt-[calc(3rem+env(safe-area-inset-top))] pb-10">
      <StarrySky candle />
      {!online && (
        <div
          role="status"
          className="relative z-10 mb-6 flex w-full max-w-content items-center gap-2 rounded-field bg-noche-800 px-4 py-3 text-body-sm text-bruma-300"
        >
          <WifiSlash size={20} aria-hidden="true" />
          Sin conexión. Si ya ingresaste en este dispositivo, podés seguir leyendo tus citas.
        </div>
      )}

      <header className="relative z-10 mb-8 text-center">
        <Logo as="h1" />
      </header>

      <motion.div animate={shake} className="relative z-10 w-full max-w-[22rem]">
        <Paper seed="entrar" padded={false} className="w-full">
          <form
            className="flex flex-col items-center gap-5 px-6 pt-7 pb-6"
            onSubmit={(e) => {
              e.preventDefault();
              void enviar(pin);
            }}
          >
            <p className="self-start font-hand text-h-sign text-tinta-900">
              Quien escribe a las estrellas…
            </p>

            <label htmlFor="pin" className="sr-only">
              PIN de {PIN_LENGTH} dígitos
            </label>
            <input
              ref={inputRef}
              id="pin"
              name="pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              maxLength={PIN_LENGTH}
              value={pin}
              disabled={bloqueado}
              aria-invalid={estado.tipo === 'error' || undefined}
              aria-describedby={estado.tipo === 'error' ? `${statusId} ${errorId}` : statusId}
              onChange={(e) => setValor(e.target.value)}
              onFocus={() => setInputFocused(true)}
              onBlur={() => setInputFocused(false)}
              className="sr-only"
            />

            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => inputRef.current?.focus()}
              className="w-full cursor-text"
            >
              <PinSeals length={PIN_LENGTH} filled={pin.length} focused={inputFocused} />
            </button>

            <p id={statusId} aria-live="polite" className="sr-only">
              {enviando ? 'Verificando el sello…' : `${pin.length} de ${PIN_LENGTH} dígitos`}
            </p>

            <div className="min-h-12 w-full" aria-live="assertive">
              {estado.tipo === 'error' && (
                <p
                  id={errorId}
                  role="alert"
                  className="flex items-start gap-2 text-body-sm text-error-papel"
                >
                  <WarningCircle size={20} className="mt-px shrink-0" aria-hidden="true" />
                  {estado.mensaje}
                </p>
              )}
              {enviando && (
                <p className="text-center text-body-sm text-sepia-700 italic">
                  El sello está mirando…
                </p>
              )}
            </div>

            <PinKeypad
              disabled={deshabilitado}
              canSubmit={pin.length === PIN_LENGTH}
              onDigit={(d) => setValor(pin + d)}
              onDelete={() => setValor(pin.slice(0, -1))}
              onSubmit={() => void enviar(pin)}
            />
          </form>
        </Paper>
      </motion.div>

      <Candle className="absolute bottom-4 left-4 z-10" />
    </main>
  );
}
