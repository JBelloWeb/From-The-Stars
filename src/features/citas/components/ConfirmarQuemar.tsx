import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';

export function ConfirmarQuemar({
  open,
  onClose,
  onConfirm,
  pending,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  pending?: boolean;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="¿Quemar esta cita?">
      <p className="mb-5 text-body text-bruma-300">No se puede deshacer.</p>
      <div className="flex gap-3">
        <Button variant="secondary" block onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="destructive" block onClick={onConfirm} disabled={pending}>
          {pending ? 'Quemando…' : 'Quemar'}
        </Button>
      </div>
    </Sheet>
  );
}
