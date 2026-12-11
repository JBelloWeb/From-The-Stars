import { Link } from 'react-router';
import { Paper } from '@/components/Paper';
import { StarrySky } from '@/components/StarrySky';

export function NotFoundPage() {
  return (
    <main className="relative flex min-h-dvh items-center justify-center px-screen">
      <StarrySky seed="perdida" />
      <Paper seed="perdida" className="relative z-10 max-w-sm text-center">
        <h1 className="font-quote text-q-feature italic">
          Esta página se perdió entre las estrellas.
        </h1>
        <Link
          to="/"
          className="mt-4 inline-flex min-h-11 items-center text-estelar-600 underline underline-offset-4"
        >
          Volver al escritorio
        </Link>
      </Paper>
    </main>
  );
}
