import { DeviceMobile } from '@phosphor-icons/react';
import { useState } from 'react';
import { Sheet } from '@/components/Sheet';
import { dispositivo, instalar, useInstalacion, type Dispositivo } from '@/lib/instalacion';

const PASOS: Record<Dispositivo, string[]> = {
  ios: [
    'Tocá Compartir, el cuadrado con la flecha hacia arriba. Si no lo ves, está en el menú •••.',
    'Elegí “Agregar a inicio”.',
    'Tocá “Agregar”.',
  ],
  android: [
    'Abrí el menú ⋮ del navegador.',
    'Elegí “Agregar a la pantalla principal” o “Instalar app”.',
    'Confirmá.',
  ],
  escritorio: [
    'Abrí esta misma dirección en el navegador del celular.',
    'Entrá a Ajustes y tocá “Agregar a la pantalla de inicio”.',
  ],
};

/** Suma la app a las del celular: con el diálogo del navegador si lo hay, si no con los pasos. */
export function InstalarRow() {
  const estado = useInstalacion();
  const [abierta, setAbierta] = useState(false);

  if (estado === 'instalada')
    return (
      <li className="flex min-h-12 items-center gap-2 px-4 text-body text-bruma-300">
        <DeviceMobile size={20} aria-hidden="true" />
        Ya está entre tus apps
      </li>
    );

  return (
    <li>
      <button
        type="button"
        onClick={() => (estado === 'lista' ? void instalar() : setAbierta(true))}
        className="flex min-h-12 w-full items-center gap-2 px-4 text-left text-body text-marfil-100"
      >
        <DeviceMobile size={20} aria-hidden="true" />
        Agregar a la pantalla de inicio
      </button>
      <Sheet open={abierta} onClose={() => setAbierta(false)} title="Agregar al celular">
        <ol className="list-decimal space-y-3 pl-6 text-body">
          {PASOS[dispositivo()].map((paso) => (
            <li key={paso}>{paso}</li>
          ))}
        </ol>
      </Sheet>
    </li>
  );
}
