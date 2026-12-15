import { Outlet, createBrowserRouter } from 'react-router';
import { Cielo } from '@/components/Cielo';
import { RequireSession } from '@/features/auth/RequireSession';
import { EscritorioPage } from '@/pages/EscritorioPage';
import { AppShell } from './AppShell';

// El escritorio va en el bundle inicial (la entrada, que trae Motion, se carga aparte); el resto se carga bajo demanda
// (igual queda en el precache del service worker para uso offline).
/** Raíz: el cielo de Velaris queda fijo detrás de todas las pantallas. */
function Raiz() {
  return (
    <>
      <Cielo />
      <Outlet />
    </>
  );
}

export const router = createBrowserRouter([
  {
    element: <Raiz />,
    // Mientras carga una pantalla diferida en la primera visita, solo el cielo.
    HydrateFallback: Cielo,
    children: [
      {
        path: '/entrar',
        lazy: async () => ({ Component: (await import('@/features/auth/EntrarPage')).EntrarPage }),
      },
      {
        element: <RequireSession />,
        children: [
          // La carta es inmersiva: sin navegación inferior.
          {
            path: '/carta',
            lazy: async () => ({
              Component: (await import('@/features/carta/CartaPage')).CartaPage,
            }),
          },
          {
            element: <AppShell />,
            children: [
              { path: '/', element: <EscritorioPage /> },
              {
                path: '/citas',
                lazy: async () => ({
                  Component: (await import('@/features/citas/CitasPage')).CitasPage,
                }),
              },
              {
                path: '/citas/nueva',
                lazy: async () => ({
                  Component: (await import('@/features/citas/CitaFormPage')).CitaNuevaPage,
                }),
              },
              {
                path: '/citas/importar',
                lazy: async () => ({
                  Component: (await import('@/features/citas/ImportarCitasPage')).ImportarCitasPage,
                }),
              },
              {
                path: '/citas/:id',
                lazy: async () => ({
                  Component: (await import('@/features/citas/CitaDetallePage')).CitaDetallePage,
                }),
              },
              {
                path: '/citas/:id/editar',
                lazy: async () => ({
                  Component: (await import('@/features/citas/CitaFormPage')).CitaEditarPage,
                }),
              },
              {
                path: '/bitacora',
                lazy: async () => ({
                  Component: (await import('@/features/bitacora/BitacoraPage')).BitacoraPage,
                }),
              },
              {
                path: '/libros/nuevo',
                lazy: async () => ({
                  Component: (await import('@/features/bitacora/LibroFormPage')).LibroNuevoPage,
                }),
              },
              {
                path: '/libros/:id',
                lazy: async () => ({
                  Component: (await import('@/features/bitacora/LibroPage')).LibroPage,
                }),
              },
              {
                path: '/libros/:id/editar',
                lazy: async () => ({
                  Component: (await import('@/features/bitacora/LibroFormPage')).LibroEditarPage,
                }),
              },
              {
                path: '/sagas/:id',
                lazy: async () => ({
                  Component: (await import('@/features/bitacora/SagaPage')).SagaPage,
                }),
              },
              {
                path: '/ajustes',
                lazy: async () => ({
                  Component: (await import('@/pages/AjustesPage')).AjustesPage,
                }),
              },
            ],
          },
        ],
      },
      {
        path: '*',
        lazy: async () => ({ Component: (await import('@/pages/NotFoundPage')).NotFoundPage }),
      },
    ],
  },
]);
