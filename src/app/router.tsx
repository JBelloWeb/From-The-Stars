import { createBrowserRouter } from 'react-router';
import { EntrarPage } from '@/features/auth/EntrarPage';
import { RequireSession } from '@/features/auth/RequireSession';
import { EscritorioPage } from '@/pages/EscritorioPage';
import { AppShell } from './AppShell';

// El escritorio y la entrada van en el bundle inicial; el resto se carga bajo demanda
// (igual queda en el precache del service worker para uso offline).
export const router = createBrowserRouter([
  { path: '/entrar', element: <EntrarPage /> },
  {
    element: <RequireSession />,
    children: [
      // La carta es inmersiva: sin navegación inferior.
      {
        path: '/carta',
        lazy: async () => ({ Component: (await import('@/pages/CartaPage')).CartaPage }),
      },
      {
        element: <AppShell />,
        children: [
          { path: '/', element: <EscritorioPage /> },
          {
            path: '/citas',
            lazy: async () => ({ Component: (await import('@/pages/CitasPage')).CitasPage }),
          },
          {
            path: '/citas/:id',
            lazy: async () => ({
              Component: (await import('@/pages/CitaDetallePage')).CitaDetallePage,
            }),
          },
          {
            path: '/bitacora',
            lazy: async () => ({ Component: (await import('@/pages/BitacoraPage')).BitacoraPage }),
          },
          {
            path: '/libros/:id',
            lazy: async () => ({ Component: (await import('@/pages/LibroPage')).LibroPage }),
          },
          {
            path: '/ajustes',
            lazy: async () => ({ Component: (await import('@/pages/AjustesPage')).AjustesPage }),
          },
        ],
      },
    ],
  },
  {
    path: '*',
    lazy: async () => ({ Component: (await import('@/pages/NotFoundPage')).NotFoundPage }),
  },
]);
