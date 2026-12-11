import { ArrowLeft } from '@phosphor-icons/react';
import { Link } from 'react-router';
import { Candle } from '@/components/Candle';
import { Paper } from '@/components/Paper';
import { StarrySky } from '@/components/StarrySky';
import { WaxSeal } from '@/components/icons/WaxSeal';

/** Pantalla inmersiva de la carta (sin nav). Fase 2: escritura, envío y respuesta. */
export function CartaPage() {
  return (
    <main className="relative flex min-h-dvh flex-col px-screen pt-[env(safe-area-inset-top)] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <StarrySky candle seed="carta" />
      <div className="relative z-10 flex h-14 items-center justify-between">
        <Link
          to="/"
          aria-label="Volver al escritorio"
          className="-ml-2 grid size-11 place-items-center text-marfil-100"
        >
          <ArrowLeft size={24} weight="light" aria-hidden="true" />
        </Link>
        <Candle />
      </div>

      <div className="relative z-10 mx-auto mt-6 w-full max-w-content">
        <Paper seed="carta" flat>
          <p className="font-hand text-h-sign text-tinta-900" aria-hidden="true">
            A las estrellas,
          </p>
          <div
            aria-hidden="true"
            className="mt-2 h-[10.5rem] bg-[repeating-linear-gradient(180deg,transparent_0_34px,var(--color-papel-300)_34px_35px)]"
          />
          <p className="mt-2 font-quote text-q-body text-tinta-700 italic">
            La pluma todavía se está afilando. Muy pronto vas a poder escribirles.
          </p>
        </Paper>
        <p className="mt-3 text-center text-body-sm text-bruma-300">Esta carta no se guardará.</p>
      </div>

      <div className="relative z-10 mt-auto flex flex-col items-center gap-2 pt-8">
        <button
          type="button"
          aria-disabled="true"
          className="rounded-full opacity-40 shadow-seal"
          aria-label="Enviar a las estrellas (próximamente)"
        >
          <WaxSeal size={64} />
        </button>
        <span className="text-label text-marfil-100" aria-hidden="true">
          Enviar a las estrellas
        </span>
      </div>
    </main>
  );
}
