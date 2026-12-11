import { Outlet } from 'react-router';
import { BottomNav } from '@/components/BottomNav';

/** Shell autenticado: contenido + navegación inferior de cuero. */
export function AppShell() {
  return (
    <div className="relative min-h-dvh pb-[calc(var(--nav-height)+env(safe-area-inset-bottom)+1.5rem)]">
      <Outlet />
      <BottomNav />
    </div>
  );
}
