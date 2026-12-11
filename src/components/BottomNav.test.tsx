import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { BottomNav } from './BottomNav';

describe('BottomNav', () => {
  it('tiene 5 destinos y marca el actual', () => {
    render(
      <MemoryRouter initialEntries={['/citas']}>
        <BottomNav />
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    expect(nav.querySelectorAll('a')).toHaveLength(5);
    expect(screen.getByRole('link', { name: 'Citas' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Escritorio' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Escribir' })).toHaveAttribute('href', '/carta');
  });
});
