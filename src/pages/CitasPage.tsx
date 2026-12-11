import { Plus } from '@phosphor-icons/react';
import { PageHeader } from '@/components/PageHeader';
import { Proximamente } from '@/components/Proximamente';

export function CitasPage() {
  return (
    <main className="mx-auto max-w-content px-screen">
      <PageHeader
        title="Citas"
        action={
          <button
            type="button"
            aria-label="Nueva cita (próximamente)"
            aria-disabled="true"
            className="grid size-11 place-items-center text-laton-400 opacity-40"
          >
            <Plus size={24} weight="light" aria-hidden="true" />
          </button>
        }
      />
      <Proximamente seed="citas-vacio">
        Todavía no guardaste citas. Las estrellas usarán su colección mientras tanto.
      </Proximamente>
    </main>
  );
}
