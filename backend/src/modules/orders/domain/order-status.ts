import { DomainError } from '../../../common/errors/domain.error';
import { OrderStatus } from '../../../common/enums';

/** Flujo de cocina: Nuevo -> Preparando -> Listo -> Entregado */
const FLOW: OrderStatus[] = [OrderStatus.Nuevo, OrderStatus.Preparando, OrderStatus.Listo, OrderStatus.Entregado];

const LABELS: Record<OrderStatus, string> = {
  [OrderStatus.Nuevo]: 'nueva',
  [OrderStatus.Preparando]: 'en preparación',
  [OrderStatus.Listo]: 'lista',
  [OrderStatus.Entregado]: 'entregada',
  [OrderStatus.Cancelado]: 'cancelada',
};

/** Solo se avanza o regresa un paso; no se puede entregar sin cobrar. */
export function assertStatusTransition(order: { status: OrderStatus; paid: boolean }, next: OrderStatus): void {
  if (order.status === OrderStatus.Cancelado || order.status === OrderStatus.Entregado) {
    throw new DomainError(`La orden ya está ${LABELS[order.status]}`);
  }
  if (next === OrderStatus.Cancelado) throw new DomainError('Para cancelar usa la acción de cancelar');

  const from = FLOW.indexOf(order.status);
  const to = FLOW.indexOf(next);
  if (Math.abs(to - from) !== 1) {
    throw new DomainError(`No se puede pasar de "${LABELS[order.status]}" a "${LABELS[next]}"`);
  }
  if (next === OrderStatus.Entregado && !order.paid) throw new DomainError('Cobra la orden antes de entregarla');
}

export function assertCancellable(order: { status: OrderStatus }): void {
  if (order.status === OrderStatus.Cancelado) throw new DomainError('La orden ya está cancelada');
  if (order.status === OrderStatus.Entregado) throw new DomainError('No se puede cancelar una orden entregada');
}
