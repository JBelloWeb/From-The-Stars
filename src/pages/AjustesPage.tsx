import { CaretRight, SignOut } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Chip } from '@/components/Chip';
import { PageHeader } from '@/components/PageHeader';
import { useCola } from '@/features/citas/cola';
import { ESTILOS_ESCENA, useEscena } from '@/lib/escena';
import { supabase } from '@/lib/supabase';
import { InstalarRow } from './InstalarRow';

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

/** Escena del escritorio: la saturada original o la noche serena. */
function EscenaRow() {
  const estilo = useEscena((s) => s.estilo);
  const elegir = useEscena((s) => s.elegir);
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 px-4 py-1 text-body text-marfil-100">
      <span id="escena-label">Escena del escritorio</span>
      <div role="group" aria-labelledby="escena-label" className="flex gap-1">
        {ESTILOS_ESCENA.map((e) => (
          <Chip key={e.id} selected={estilo === e.id} onToggle={() => elegir(e.id)}>
            {e.etiqueta}
          </Chip>
        ))}
      </div>
    </li>
  );
}

export function AjustesPage() {
  const navigate = useNavigate();
  const sinSubir = useCola((s) => s.ops.filter((o) => !o.hecha).length);
  return (
    <main className="mx-auto max-w-content px-screen">
      <PageHeader title="Ajustes" />
      <Group title="Apariencia">
        <EscenaRow />
        <Row label="Tema" value="Nocturno" />
        <Row label="Cartas en letra de imprenta" />
        <Row label="Reducir animaciones" value="Auto" />
      </Group>
      <Group title="Respuestas">
        <Row label="Usar colección base" />
      </Group>
      <Group title="En el celular">
        <InstalarRow />
      </Group>
      <Group title="Cuenta">
        <li>
          <button
            type="button"
            onClick={async () => {
              const { error } = await supabase.auth.signOut();
              // Sin conexión no se puede avisar al servidor: se cierra al menos en este dispositivo.
              if (error) await supabase.auth.signOut({ scope: 'local' });
              navigate('/entrar', { replace: true });
            }}
            className="flex min-h-12 w-full items-center gap-2 px-4 text-left text-body text-error-noche"
          >
            <SignOut size={20} aria-hidden="true" />
            Cerrar sesión
          </button>
          {sinSubir > 0 && (
            <p className="px-4 pb-3 text-body-sm text-bruma-300">
              {sinSubir === 1 ? 'Hay 1 cambio' : `Hay ${sinSubir} cambios`} sin subir. Si cerrás
              sesión, queda guardado en este dispositivo y se sube cuando vuelvas a entrar.
            </p>
          )}
        </li>
      </Group>
      <p className="mt-6 text-center text-caption text-bruma-300">Versión {__APP_VERSION__}</p>
    </main>
  );
}
