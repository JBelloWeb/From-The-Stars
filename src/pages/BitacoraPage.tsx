import { PageHeader } from '@/components/PageHeader';
import { Proximamente } from '@/components/Proximamente';

export function BitacoraPage() {
  return (
    <main className="mx-auto max-w-content px-screen">
      <PageHeader title="Bitácora" />
      <Proximamente seed="bitacora-vacia">
        La estantería espera sus primeros lomos: libros, sagas, lecturas y reflexiones.
      </Proximamente>
    </main>
  );
}
