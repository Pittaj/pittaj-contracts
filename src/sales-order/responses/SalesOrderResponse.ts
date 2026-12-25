/**
 * @fileoverview Response DTO principal para SalesOrder
 * @module SalesOrderResponse
 * @version 1.0.0
 *
 * DTO completo de la orden de venta. Co-ubicado con get-by-id query.
 * Usado como base por todos los mapeos de respuesta.
 */

import type { SalesOrderLinePrimitives } from '../primitives/index.js';
import type { SalesOrderPaymentPrimitives } from '../primitives/index.js';
import type { DeliveryAddressPrimitives } from '../primitives/index.js';
import type { SalesOrderStatus } from '../constants/pedido.js';

/**
 * Response DTO para orden de venta individual.
 *
 * @interface SalesOrderResponse
 * @since 1.0.0
 */
export interface SalesOrderResponse {
  readonly id: string;
  readonly orderNumber: string;
  readonly status: SalesOrderStatus;
  readonly customerId: string;
  readonly locationId: string;
  readonly userId: string;
  readonly assignedTo: string | null;
  readonly lines: SalesOrderLinePrimitives[];
  readonly payments: SalesOrderPaymentPrimitives[];
  readonly subtotalAmount: number;
  readonly discountAmount: number;
  readonly taxAmount: number;
  readonly totalAmount: number;
  readonly totalPaid: number;

  /**
   * Lo que falta por cobrar **según los abonos registrados en el propio pedido**.
   *
   * ⚠️ **No es necesariamente lo que el cliente debe por este pedido.** Cobranza puede aplicarle
   * cobros, y esos no viven aquí: viven en las aplicaciones del cobro. La deuda real es este número
   * menos esas aplicaciones, y **quien la sabe es cuentas por cobrar** (`GET /receivables`).
   *
   * Se llamaba `balanceDue`, y ese nombre miente en cuanto un cobro toca el pedido — la misma forma
   * de BUG-030: un número que parece un saldo y no lo es.
   */
  readonly pendingOnOrder: number;
  readonly currency: string;
  readonly itemCount: number;
  readonly deliveryAddress: DeliveryAddressPrimitives | null;
  readonly estimatedDeliveryDate: Date | null;
  readonly notes: string | null;
  readonly cancellationReason: string | null;
  /** V2: por qué se cerró sin surtir todo. */
  readonly closeReason: string | null;
  /** V2: el folio que tuvo como cotización (`COT-…`); null si nació directo como pedido. */
  readonly quoteNumber: string | null;
  /** V2: vigencia de la cotización, `AAAA-MM-DD`. */
  readonly validUntil: string | null;
  readonly quotedAt: Date | null;
  readonly confirmedAt: Date | null;
  readonly closedAt: Date | null;
  readonly cancelledAt: Date | null;

  readonly tenantId: string;
  readonly createdAt: Date;
  readonly createdBy: string | null;
  readonly updatedAt: Date | null;
  readonly version: number;
}
