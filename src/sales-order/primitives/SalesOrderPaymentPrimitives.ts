import type { SalePaymentBasePrimitives } from '../../shared/index.js';

export interface SalesOrderPaymentPrimitives extends SalePaymentBasePrimitives {
  readonly dueDate: Date | null;
  /** V8 · Cuándo se recibió el anticipo (ISO): fecha de su póliza y de su CFDI. Null en los de antes. */
  readonly paidAt?: string | null;
}
