import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { LazyToaster } from '@/app/LazyToaster';
import { router } from '@/app/router';
import { crearPersister, crearQueryClient, opcionesPersistencia } from '@/lib/cacheOffline';
import { supabase } from '@/lib/supabase';
import '@/lib/instalacion';
import '@/styles/index.css';

const queryClient = crearQueryClient();
const persister = crearPersister();

// Al cerrar sesión no queda nada guardado en el dispositivo.
supabase.auth.onAuthStateChange((evento) => {
  if (evento !== 'SIGNED_OUT') return;
  queryClient.clear();
  void persister.removeClient();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={opcionesPersistencia(persister)}
    >
      <RouterProvider router={router} />
      <LazyToaster />
    </PersistQueryClientProvider>
  </StrictMode>,
);
