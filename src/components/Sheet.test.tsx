import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Sheet } from './Sheet';

describe('Sheet', () => {
  it('es un dialog con título y cierra con Escape', async () => {
    const onClose = vi.fn();
    render(
      <Sheet open onClose={onClose} title="Filtrar por libro">
        <button type="button">Todos</button>
      </Sheet>,
    );
    expect(screen.getByRole('dialog', { name: 'Filtrar por libro' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('no renderiza nada cerrada', () => {
    render(
      <Sheet open={false} onClose={() => {}} title="x">
        hola
      </Sheet>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
