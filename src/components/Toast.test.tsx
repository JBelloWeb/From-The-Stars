import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast, useToastStore } from '@/stores/toast';
import { Toaster } from './Toast';

describe('Toaster', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useToastStore.setState({ toasts: [] });
  });
  afterEach(() => vi.useRealTimers());

  it('muestra el toast y lo retira a los 2,5 s', () => {
    render(<Toaster />);
    act(() => {
      toast('Cita guardada', 'success');
    });
    expect(screen.getByRole('status')).toHaveTextContent('Cita guardada');
    // Confirmación: solo para el lector de pantalla (Correcciones §3).
    expect(screen.getByRole('status')).toHaveClass('sr-only');
    act(() => {
      vi.advanceTimersByTime(2600);
    });
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });

  it('los errores sí se ven', () => {
    render(<Toaster />);
    act(() => {
      toast('No se pudo guardar', 'error');
    });
    expect(screen.getByRole('alert')).not.toHaveClass('sr-only');
  });
});
