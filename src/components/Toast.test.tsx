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
    act(() => {
      vi.advanceTimersByTime(2600);
    });
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});
