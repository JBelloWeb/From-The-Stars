import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { QuoteCard } from './QuoteCard';

describe('QuoteCard', () => {
  it('muestra cita y firma con personaje y libro', () => {
    render(<QuoteCard id="c1" texto="Una cita." personaje="Feyre" libro="ACOTAR" />);
    expect(screen.getByText('Una cita.')).toBeInTheDocument();
    expect(screen.getByText('— Feyre, ACOTAR')).toBeInTheDocument();
    expect(screen.getByText('ACOTAR').tagName).toBe('CITE');
  });

  it('sin personaje firma desde las estrellas', () => {
    render(<QuoteCard id="c2" texto="Narrador." libro="Libro" />);
    expect(screen.getByText('— Desde las Estrellas')).toBeInTheDocument();
  });

  it('marca sellada y categorías', () => {
    render(<QuoteCard id="c3" texto="x" sellada categorias={['consuelo', 'amor']} />);
    expect(screen.getByText('Sellada')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Categorías' }).children).toHaveLength(2);
  });
});
