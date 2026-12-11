import { useParams } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Proximamente } from '@/components/Proximamente';

export function LibroPage() {
  const { id } = useParams();
  return (
    <main className="mx-auto max-w-content px-screen">
      <PageHeader title="Ficha" back="/bitacora" />
      <Proximamente seed={`libro-${id ?? ''}`}>
        La ficha de este libro todavía no tiene tinta.
      </Proximamente>
    </main>
  );
}
