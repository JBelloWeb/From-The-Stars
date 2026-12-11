import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PaperInput, PaperTextarea } from './PaperInput';

describe('PaperInput', () => {
  it('asocia label y error con aria', () => {
    render(<PaperInput label="Personaje" error="Falta el personaje" />);
    const input = screen.getByLabelText('Personaje');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Falta el personaje');
  });

  it('usa la ayuda como descripción si no hay error', () => {
    render(<PaperInput label="Página" hint="Opcional" />);
    expect(screen.getByLabelText('Página')).toHaveAccessibleDescription('Opcional');
    expect(screen.getByLabelText('Página')).not.toHaveAttribute('aria-invalid');
  });
});

describe('PaperTextarea', () => {
  it('renderiza con label visible', () => {
    render(<PaperTextarea label="Cita" tone="quote" defaultValue="Hola" />);
    expect(screen.getByLabelText('Cita')).toHaveValue('Hola');
  });
});
