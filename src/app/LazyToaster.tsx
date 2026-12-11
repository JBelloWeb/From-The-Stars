import { Suspense, lazy } from 'react';

// Los toasts animan con Motion: se cargan aparte para no sumar Motion al JS inicial.
// Lo que se muestre antes de que lleguen queda en el store y aparece al montarse.
const Toaster = lazy(async () => ({ default: (await import('@/components/Toast')).Toaster }));

export function LazyToaster() {
  return (
    <Suspense fallback={null}>
      <Toaster />
    </Suspense>
  );
}
