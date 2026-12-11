import { Books, PenNib, Quotes } from '@phosphor-icons/react';
import { Link } from 'react-router';
import { Candle } from '@/components/Candle';
import { Logo } from '@/components/Logo';
import { Paper } from '@/components/Paper';
import { QuoteCard } from '@/components/QuoteCard';
import { StarrySky } from '@/components/StarrySky';

export function EscritorioPage() {
  return (
    <main>
      {/* Ventana al cielo (≈ 35 % del alto) */}
      <section className="relative flex h-[35dvh] min-h-52 flex-col items-center justify-center border-b-4 border-madera-500 pt-[env(safe-area-inset-top)]">
        <StarrySky candle seed="escritorio" />
        <Logo as="h1" className="relative z-10" />
        <Candle className="absolute top-[calc(0.75rem+env(safe-area-inset-top))] right-3 z-10" />
      </section>

      {/* Escritorio de madera */}
      <div className="texture-wood min-h-[65dvh] px-screen pt-6 pb-8">
        <div className="mx-auto flex max-w-content flex-col gap-6">
          <Link to="/carta" className="block rounded-paper">
            <Paper
              seed="cta-carta"
              className="transition-transform duration-(--dur-s) ease-standard hover:-translate-y-0.5"
            >
              <div className="flex items-start gap-3">
                <PenNib
                  size={28}
                  weight="light"
                  className="mt-1 shrink-0 text-laton-600"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-hand text-h-sign text-tinta-900">Escribir a las estrellas</p>
                  <p className="text-body-sm text-sepia-700">Lo que escribas no se guarda.</p>
                </div>
              </div>
            </Paper>
          </Link>

          <section aria-labelledby="cita-hoy" className="flex flex-col gap-2">
            <h2
              id="cita-hoy"
              className="w-fit rounded-control bg-madera-800 px-1 text-caption text-bruma-300 [font-variant-caps:all-small-caps]"
            >
              Una cita para hoy
            </h2>
            <QuoteCard
              id="cita-de-muestra"
              texto="Las estrellas guardan silencio hasta que alguien se anima a escribirles."
            />
          </section>

          <div className="grid grid-cols-2 gap-3">
            <Link
              to="/citas"
              className="flex min-h-20 flex-col justify-between rounded-field bg-noche-800 p-3 text-marfil-100 shadow-surface"
            >
              <Quotes size={24} weight="light" className="text-laton-400" aria-hidden="true" />
              <span className="text-body-sm">
                <span className="text-title">—</span> citas
              </span>
            </Link>
            <Link
              to="/bitacora"
              className="flex min-h-20 flex-col justify-between rounded-field bg-noche-800 p-3 text-marfil-100 shadow-surface"
            >
              <Books size={24} weight="light" className="text-laton-400" aria-hidden="true" />
              <span className="text-body-sm">
                <span className="text-title">—</span> leyendo
              </span>
            </Link>
          </div>

          <p className="w-fit rounded-control bg-madera-800 px-1 text-body-sm text-bruma-300">
            Leyendo ahora: la bitácora todavía está en blanco.
          </p>
        </div>
      </div>
    </main>
  );
}
