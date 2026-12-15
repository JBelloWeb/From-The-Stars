import { Outlet } from 'react-router';

/**
 * Shell autenticado. Sin barra de navegación (Correcciones §4): se navega desde los objetos del
 * escritorio y cada pantalla vuelve con el monograma o la flecha de su cabecera.
 */
export function AppShell() {
  return (
    <div className="relative min-h-dvh pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
      <Outlet />
    </div>
  );
}
