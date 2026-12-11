import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Combobox, type ComboboxOption } from './Combobox';

const LIBROS: ComboboxOption[] = [
  { id: '1', label: 'Rayuela', hint: 'Cortázar' },
  { id: '2', label: 'Ficciones', hint: 'Borges' },
];

function Harness({
  onSelect = () => {},
  onCreate,
}: {
  onSelect?: (o: ComboboxOption) => void;
  onCreate?: (q: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [elegido, setElegido] = useState<ComboboxOption | null>(null);
  const options = LIBROS.filter((l) => l.label.toLowerCase().includes(query.toLowerCase()));
  return (
    <Combobox
      label="Libro"
      selectedLabel={elegido?.label ?? null}
      options={options}
      query={query}
      onQueryChange={setQuery}
      onSelect={(o) => {
        setElegido(o);
        onSelect(o);
      }}
      onCreate={onCreate}
    />
  );
}

describe('Combobox', () => {
  it('abre la lista al enfocar y elige con flechas + Enter', async () => {
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);
    const input = screen.getByRole('combobox', { name: 'Libro' });
    expect(input).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('option')).toHaveLength(2);

    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: /Ficciones/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(input).toHaveAttribute('aria-activedescendant', expect.stringContaining('op-1'));
    await userEvent.keyboard('{Enter}');

    expect(onSelect).toHaveBeenCalledWith(LIBROS[1]);
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveValue('Ficciones');
  });

  it('filtra al escribir y elige con el mouse', async () => {
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);
    await userEvent.type(screen.getByRole('combobox'), 'ray');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await userEvent.click(screen.getByRole('option', { name: /Rayuela/ }));
    expect(onSelect).toHaveBeenCalledWith(LIBROS[0]);
  });

  it('ofrece crear lo escrito si no existe', async () => {
    const onCreate = vi.fn();
    render(<Harness onCreate={onCreate} />);
    await userEvent.type(screen.getByRole('combobox'), 'Pedro Páramo');
    const crear = screen.getByRole('option', { name: 'Crear «Pedro Páramo»' });
    await userEvent.click(crear);
    expect(onCreate).toHaveBeenCalledWith('Pedro Páramo');
  });

  it('no ofrece crear si coincide exacto; Esc cierra', async () => {
    render(<Harness onCreate={() => {}} />);
    const input = screen.getByRole('combobox');
    await userEvent.type(input, 'rayuela');
    expect(screen.queryByRole('option', { name: /Crear/ })).toBeNull();
    await userEvent.keyboard('{Escape}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });
});
