import { Suspense, lazy } from 'react';
import { Outlet } from 'react-router';

// Aparte del JS inicial: no hace falta para pintar el escritorio.
const Sincronizador = lazy(() => import('@/features/citas/Sincronizador'));

/**
 * Shell autenticado. Sin barra de navegación (Correcciones §4): se navega desde los objetos del
 * escritorio y cada pantalla vuelve con el monograma o la flecha de su cabecera.
 */
export function AppShell() {
  return (
    <div className="relative min-h-dvh pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
      <Outlet />
      <Suspense fallback={null}>
        <Sincronizador />
      </Suspense>
    </div>
  );
}
