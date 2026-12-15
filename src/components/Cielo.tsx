import { ESCENAS, useEscena } from '@/lib/escena';
import { StarrySky } from './StarrySky';

/**
 * Cielo de Velaris (Correcciones §13): fondo fijo de todas las pantallas para que no haya salto
 * de estilo con el escritorio. Noche índigo, nebulosas violeta y vino, estrellas, el resplandor
 * desenfocado de la ciudad de la escena abajo y niebla que se desplaza muy despacio.
 * Decorativo; la niebla queda quieta con movimiento reducido.
 */
export function Cielo() {
  const horizontal = useEscena((s) => ESCENAS[s.estilo].horizontal.src);
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,var(--color-noche-950)_0%,#15113a_45%,#1d1846_100%)]" />

      {/* Nebulosas */}
      <div className="absolute inset-0 bg-[radial-gradient(60%_40%_at_85%_12%,rgb(122_84_200/0.30),transparent_70%),radial-gradient(55%_35%_at_8%_45%,rgb(43_76_155/0.28),transparent_70%),radial-gradient(50%_30%_at_90%_80%,rgb(107_31_51/0.22),transparent_70%)]" />

      <StarrySky seed="velaris" count={70} fondo={false} />

      {/* Resplandor de la ciudad bajo las montañas, tomado de la escena y desenfocado. */}
      <div
        className="absolute inset-x-0 bottom-0 h-[50%] scale-110 bg-no-repeat opacity-45 blur-[20px] saturate-[1.2] [mask-image:linear-gradient(to_bottom,transparent,black_45%)]"
        style={{
          backgroundImage: `url(${horizontal})`,
          // Solo la franja de montañas y ciudad (≈ 30–64 % del alto de la escena), nada del escritorio.
          backgroundSize: 'auto 300%',
          backgroundPosition: '50% 46%',
        }}
      />

      {/* Niebla: dos capas de ruido lavanda que se desplazan en sentidos opuestos. */}
      <div className="niebla absolute -inset-x-1/4 bottom-0 h-[60%] opacity-[0.22] motion-safe:animate-niebla" />
      <div className="niebla absolute -inset-x-1/4 bottom-[-10%] h-[45%] opacity-[0.16] [animation-direction:alternate-reverse] [background-size:900px_420px] motion-safe:animate-niebla" />
    </div>
  );
}
