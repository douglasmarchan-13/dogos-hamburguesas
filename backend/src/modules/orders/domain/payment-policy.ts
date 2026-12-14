import { DomainError } from '../../../common/errors/domain.error';
import { PaymentMethod } from '../../../common/enums';
import { round2 } from '../../../common/utils/money';

export interface PaymentInput {
  method: PaymentMethod;
  /** Efectivo: lo que entregó el cliente (por defecto, el total exacto). */
  received?: number;
  /** Mixto: parte pagada en efectivo. */
  cashAmount?: number;
  /** Mixto: método del resto. */
  restMethod?: PaymentMethod;
  terminal?: string;
  reference?: string;
}

export interface PaymentPart {
  method: PaymentMethod;
  amount: number;
  received: number | null;
  changeGiven: number;
  terminal: string | null;
  reference: string | null;
}

export interface ResolvedPayment {
  method: PaymentMethod;
  parts: PaymentPart[];
  change: number;
}

const fmt = (n: number) => `$${n.toFixed(2)}`;

/** Valida un cobro contra el total y lo descompone en partes por método. */
export function resolvePayment(total: number, input: PaymentInput): ResolvedPayment {
  if (total <= 0) throw new DomainError('La orden no tiene importe a cobrar');
  const terminal = input.terminal?.trim() || null;
  const reference = input.reference?.trim() || null;

  switch (input.method) {
    case PaymentMethod.Efectivo: {
      const received = round2(input.received ?? total);
      if (received < total) throw new DomainError(`Efectivo insuficiente: faltan ${fmt(round2(total - received))}`);
      const change = round2(received - total);
      return {
        method: input.method,
        change,
        parts: [{ method: PaymentMethod.Efectivo, amount: total, received, changeGiven: change, terminal: null, reference: null }],
      };
    }
    case PaymentMethod.Transferencia:
    case PaymentMethod.Tarjeta:
      return {
        method: input.method,
        change: 0,
        parts: [{ method: input.method, amount: total, received: null, changeGiven: 0, terminal, reference }],
      };
    case PaymentMethod.Mixto: {
      const cash = round2(input.cashAmount ?? 0);
      if (cash <= 0 || cash >= total) throw new DomainError('En pago mixto el efectivo debe ser mayor a 0 y menor al total');
      if (input.restMethod !== PaymentMethod.Transferencia && input.restMethod !== PaymentMethod.Tarjeta) {
        throw new DomainError('En pago mixto el resto debe ser por transferencia o tarjeta');
      }
      return {
        method: input.method,
        change: 0,
        parts: [
          { method: PaymentMethod.Efectivo, amount: cash, received: cash, changeGiven: 0, terminal: null, reference: null },
          { method: input.restMethod, amount: round2(total - cash), received: null, changeGiven: 0, terminal, reference },
        ],
      };
    }
    default:
      throw new DomainError('Método de pago no soportado');
  }
}
