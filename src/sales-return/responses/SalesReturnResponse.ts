/**
 * @fileoverview DTO de respuesta para SalesReturn (devolución — lectura/sync).
 *
 * Espejo del agregado desktop Pittaj.Domain.SalesReturn.SalesReturn (ADR-007): documento
 * de egreso propio ligado al ticket origen. Shape que ambos lados serializan/parsean: el
 * desktop lo produce en su Describe (push) y lo consume en ApplySalesReturnAsync (pull);
 * la nube lo emite desde SalesReturnResponseMapper. Las líneas (lines[]) viven en la tabla
 * hija sales_return_lines y viajan anidadas en el DTO del padre.
 *
 * El desktop NO modela tenantId (lo estampa el backend por el JWT): no viaja.
 *
 * FOLIO: el DEV-###### lo acuña quien crea la devolución (desktop = contador local; nube =
 * document-series assign-folio con fallback a contador por tenant). La nube es RELAY del
 * folio en el sync (no lo re-genera). El folio NC-###### de la nota de crédito enlazada
 * (creditNoteId) lo acuña quien procesa la devolución.
 *
 * @module Contracts/SalesReturn
 */

import type { ReturnResolutionPrimitive } from '../primitives/salesReturnPrimitives.js';

/** Renglón de una devolución (entidad hija). Snapshot del producto devuelto. */
export interface SalesReturnLineResponse {
    readonly id: string;
    readonly productId: string;
    readonly productName: string;
    /** Cantidad devuelta (> 0). */
    readonly quantity: number;
    /** Precio unitario del producto devuelto. */
    readonly unitPrice: number;
    /** Importe del renglón (quantity × unitPrice). */
    readonly lineTotal: number;
    /** true = la línea reingresa a inventario (movimiento IN/RETURN). */
    readonly restock: boolean;
    /** V7 · El renglón de la remisión que se devolvió (solo en las devoluciones contra remisión). */
    readonly deliveryLineId?: string | null;
}

/** DTO de respuesta para consultas/sync de devoluciones. */
export interface SalesReturnResponse {
    readonly id: string;
    /** Folio DEV-###### del documento de devolución. */
    readonly folio: string;
    /** Ticket de venta origen (null = devolución sin ticket ligado). */
    readonly originTicketId: string | null;
    /** V7 · La remisión contra la que se devolvió (null en las devoluciones de caja). */
    readonly originDeliveryId?: string | null;
    /** Motivo de la devolución (texto libre). */
    readonly reason: string;
    /** Resolución del importe: CASH | CREDIT_NOTE | TRANSFER. */
    readonly resolution: ReturnResolutionPrimitive;
    /** Importe total de la devolución (suma de los renglones). */
    readonly totalAmount: number;
    /** Moneda (ej. "MXN"). */
    readonly currency: string;
    /** Operador que procesó la devolución. Desde ADR-016 el operador ES el cajero. */
    readonly operatorId: string;
    /**
     * @deprecated Nombre viejo de `operatorId`. Se sigue emitiendo y leyendo durante el
     * despliegue escalonado (ADR-012: nada rompe en un solo salto) y se retira después,
     * cuando toda la flota esté en una versión que use `operatorId`.
     */
    readonly cashierId: string;
    /** Nota de crédito emitida (id) cuando resolution = CREDIT_NOTE (null en CASH). */
    readonly creditNoteId: string | null;

    /**
     * Forma de pago con la que se envió el reembolso. **Solo la llevan las devoluciones
     * `TRANSFER`**; null en las otras dos y en todo lo devuelto antes de que existiera.
     *
     * Es lo que permite que la contabilidad resuelva la cuenta puente correcta
     * (`forPaymentMethod` mira el método concreto antes que el tipo) en vez de dar por supuesto
     * que todo reembolso salió del cajón — que es lo que hacía el lector hasta ahora.
     */
    readonly refundMethodId: string | null;
    /** Tipo del método (CASH | CARD | TRANSFER | …), snapshot al devolver. */
    readonly refundMethodType: string | null;
    /** Nombre visible del método, para leer la devolución sin resolver el catálogo. */
    readonly refundMethodName: string | null;

    /**
     * C0 de plan-caja-sin-salir · Sesión de caja en la que se hizo. Con ella el turno sabe qué
     * devoluciones son suyas (también las de nota de crédito y transferencia, que no mueven el
     * cajón). Null en las anteriores al cambio.
     */
    readonly sessionId?: string | null;
    /** C0 · Cuenta de banco de la que salió el reembolso (solo TRANSFER; null si no se dijo). */
    readonly refundAccountId?: string | null;

    /** Renglones (tabla hija sales_return_lines). */
    readonly lines: SalesReturnLineResponse[];

    /** Versión para optimistic locking. */
    readonly version: number;
    /** Fecha de creación (ISO 8601). */
    readonly createdAt?: string;
    /** Fecha de última actualización (ISO 8601). */
    readonly updatedAt?: string;
}
