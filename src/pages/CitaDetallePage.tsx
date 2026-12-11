import { useParams } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Proximamente } from '@/components/Proximamente';

export function CitaDetallePage() {
  const { id } = useParams();
  return (
    <main className="mx-auto max-w-content px-screen">
      <PageHeader title="Cita" back="/citas" />
      <Proximamente seed={`cita-${id ?? ''}`}>
        Esta cita todavía descansa en el cajón. Pronto vas a poder leerla, sellarla o editarla acá.
      </Proximamente>
    </main>
  );
}
