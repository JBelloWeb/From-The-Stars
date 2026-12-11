import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Chip } from './Chip';

function Toggleable() {
  const [on, setOn] = useState(false);
  return (
    <Chip selected={on} onToggle={setOn}>
      Consuelo
    </Chip>
  );
}

describe('Chip', () => {
  it('alterna aria-pressed', async () => {
    render(<Toggleable />);
    const chip = screen.getByRole('button', { name: 'Consuelo' });
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
  });

  it('sin onToggle es una etiqueta, no un botón', () => {
    render(<Chip surface="paper">amor</Chip>);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('amor')).toBeInTheDocument();
  });
});
