import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { dispositivo } from '@/lib/instalacion';
import { InstalarRow } from './InstalarRow';

const boton = () => screen.getByRole('button', { name: 'Agregar a la pantalla de inicio' });

describe('InstalarRow', () => {
  it('sin diálogo del navegador muestra los pasos', async () => {
    render(<InstalarRow />);
    await userEvent.click(boton());
    expect(screen.getByRole('dialog', { name: 'Agregar al celular' })).toBeInTheDocument();
  });

  it('con diálogo lo abre una sola vez, y al instalarse lo refleja', async () => {
    render(<InstalarRow />);
    const prompt = vi.fn(async () => {});
    const evento = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
    });
    act(() => void window.dispatchEvent(evento));
    expect(evento.defaultPrevented).toBe(true);
    await userEvent.click(boton());
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(boton());
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    act(() => void window.dispatchEvent(new Event('appinstalled')));
    expect(screen.getByText('Ya está entre tus apps')).toBeInTheDocument();
  });
});

describe('dispositivo', () => {
  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5, 'ios'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, 'ios'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, 'escritorio'],
    ['Mozilla/5.0 (Linux; Android 15; Pixel 7)', 5, 'android'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0, 'escritorio'],
  ])('%s (%i toques) → %s', (userAgent, maxTouchPoints, esperado) => {
    expect(dispositivo({ userAgent, maxTouchPoints })).toBe(esperado);
  });
});
