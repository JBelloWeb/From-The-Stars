import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { EstrellasFijas, EstrellasPuntuacion } from './Estrellas';

function Controlado({ inicial = null as number | null, onChange = vi.fn() }) {
  const [v, setV] = useState(inicial);
  return (
    <EstrellasPuntuacion
      valor={v}
      onChange={(n) => {
        setV(n);
        onChange(n);
      }}
    />
  );
}

/** Simula un toque en la mitad izquierda o derecha de la estrella `i`. */
function tocar(i: number, mitad: 'izquierda' | 'derecha') {
  const el = document.querySelector<HTMLElement>(`[data-estrella="${i}"]`)!;
  el.getBoundingClientRect = () =>
    ({ left: 0, width: 40, top: 0, height: 44, right: 40, bottom: 44 }) as DOMRect;
  fireEvent.click(el, { clientX: mitad === 'izquierda' ? 10 : 30 });
}

describe('EstrellasPuntuacion', () => {
  it('es un slider accesible con el valor en texto', () => {
    render(<Controlado inicial={3.5} />);
    const s = screen.getByRole('slider', { name: 'Puntuación' });
    expect(s).toHaveAttribute('aria-valuenow', '3.5');
    expect(s).toHaveAttribute('aria-valuetext', '3,5 de 5');
  });

  it('tocar la mitad izquierda de la 4.ª estrella da 3,5', () => {
    const onChange = vi.fn();
    render(<Controlado onChange={onChange} />);
    tocar(4, 'izquierda');
    expect(onChange).toHaveBeenLastCalledWith(3.5);
    tocar(4, 'derecha');
    expect(onChange).toHaveBeenLastCalledWith(4);
  });

  it('tocar el mismo valor lo borra', () => {
    const onChange = vi.fn();
    render(<Controlado inicial={4} onChange={onChange} />);
    tocar(4, 'derecha');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('con flechas sube y baja de a media estrella; no existe el 0', async () => {
    const onChange = vi.fn();
    render(<Controlado inicial={1} onChange={onChange} />);
    const s = screen.getByRole('slider');
    s.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith(1.5);
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(s).toHaveAttribute('aria-valuetext', 'Sin puntuar');
    await userEvent.keyboard('{End}');
    expect(onChange).toHaveBeenLastCalledWith(5);
  });

  it('deshabilitado no cambia y explica por qué', async () => {
    const onChange = vi.fn();
    render(
      <EstrellasPuntuacion
        valor={null}
        onChange={onChange}
        deshabilitado
        motivo="Puntuá cuando lo hayas leído."
      />,
    );
    const s = screen.getByRole('slider');
    expect(s).toHaveAttribute('aria-disabled', 'true');
    expect(s).toHaveAccessibleDescription('Puntuá cuando lo hayas leído.');
    s.focus();
    await userEvent.keyboard('{ArrowRight}');
    tocar(3, 'derecha');
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('EstrellasFijas', () => {
  it('muestra media estrella y la anuncia', () => {
    render(<EstrellasFijas valor={4.5} />);
    expect(screen.getByRole('img', { name: '4,5 de 5' })).toBeInTheDocument();
  });
});
