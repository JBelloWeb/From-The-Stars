import { Books, Gear, PenNib, Quotes, type Icon } from '@phosphor-icons/react';
import { NavLink } from 'react-router';
import { cn } from '@/lib/cn';
import { StarEight } from './icons/StarEight';
import { WaxSeal } from './icons/WaxSeal';

interface NavItem {
  to: string;
  label: string;
  icon: Icon;
  end?: boolean;
}

const left: NavItem[] = [
  { to: '/', label: 'Escritorio', icon: PenNib, end: true },
  { to: '/citas', label: 'Citas', icon: Quotes },
];
const right: NavItem[] = [
  { to: '/bitacora', label: 'Bitácora', icon: Books },
  { to: '/ajustes', label: 'Ajustes', icon: Gear },
];

function Item({ to, label, icon: IconCmp, end }: NavItem) {
  return (
    <li className="flex flex-1 justify-center">
      <NavLink
        to={to}
        end={end}
        className={({ isActive }) =>
          cn(
            'relative flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 px-1 pt-2 pb-1',
            'text-caption transition-colors duration-(--dur-s) ease-standard',
            isActive ? 'text-laton-400' : 'text-bruma-300 hover:text-marfil-100',
          )
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <StarEight size={8} filled className="absolute top-0.5" aria-hidden="true" />
            )}
            <IconCmp size={28} weight={isActive ? 'fill' : 'light'} aria-hidden="true" />
            <span>{label}</span>
          </>
        )}
      </NavLink>
    </li>
  );
}

/** Navegación inferior de cuero con sello de lacre central para "Escribir". */
export function BottomNav() {
  return (
    <nav
      aria-label="Principal"
      className="texture-leather fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_18px_rgb(0_0_0/0.35)]"
    >
      <ul className="mx-auto flex h-(--nav-height) max-w-content items-stretch px-1">
        {left.map((i) => (
          <Item key={i.to} {...i} />
        ))}
        <li className="flex flex-1 justify-center">
          <NavLink
            to="/carta"
            className="group relative -mt-3 flex flex-col items-center text-caption text-marfil-100"
          >
            <span className="rounded-full shadow-seal transition-transform duration-(--dur-xs) ease-standard group-active:scale-[0.92]">
              <WaxSeal size={56} />
            </span>
            <span className="mt-0.5">Escribir</span>
          </NavLink>
        </li>
        {right.map((i) => (
          <Item key={i.to} {...i} />
        ))}
      </ul>
    </nav>
  );
}
