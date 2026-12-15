import { CaretRight, SignOut } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { supabase } from '@/lib/supabase';

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 px-1 font-display text-caption tracking-[0.16em] text-bruma-300 uppercase">
        {title}
      </h2>
      <ul className="vidrio divide-y divide-marfil-100/10 overflow-hidden rounded-sheet">
        {children}
      </ul>
    </section>
  );
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <li className="flex min-h-12 items-center justify-between gap-3 px-4 text-body text-marfil-100">
      <span>{label}</span>
      <span className="flex items-center gap-1 text-body-sm text-bruma-300">
        {value ?? 'Próximamente'}
        <CaretRight size={16} aria-hidden="true" />
      </span>
    </li>
  );
}

export function AjustesPage() {
  const navigate = useNavigate();
  return (
    <main className="mx-auto max-w-content px-screen">
      <PageHeader title="Ajustes" />
      <Group title="Apariencia">
        <Row label="Tema" value="Nocturno" />
        <Row label="Cartas en letra de imprenta" />
        <Row label="Reducir animaciones" value="Auto" />
      </Group>
      <Group title="Respuestas">
        <Row label="Usar colección base" />
      </Group>
      <Group title="Cuenta">
        <li>
          <button
            type="button"
            onClick={async () => {
              await supabase.auth.signOut();
              navigate('/entrar', { replace: true });
            }}
            className="flex min-h-12 w-full items-center gap-2 px-4 text-left text-body text-error-noche"
          >
            <SignOut size={20} aria-hidden="true" />
            Cerrar sesión
          </button>
        </li>
      </Group>
      <p className="mt-6 text-center text-caption text-bruma-300">Versión {__APP_VERSION__}</p>
    </main>
  );
}
