/**
 * @fileoverview La orden de compra tal como la leen la web y el escritorio (y viaja por sync).
 * @module Contracts/PurchaseOrder/Responses
 *
 * La orden es una petición (OC-1). Sus importes son **lo pactado**, no deuda: lo que se debe sale de
 * las compras (`deudaDeLaCompra`). El avance —cuánto ya es compra, cuánto llegó, qué falta— se
 * deriva con `avanceDeLaOrden` de los renglones de sus compras y no se guarda.
 */
import type { AvanceDeLaOrden, EstadoDeLaOrden, PurchaseOrderStatus } from '../avanceDeLaOrden.js';

/** De dónde salió la orden: a mano, de una cotización, de una solicitud o de Reabastecimiento. */
export const PURCHASE_ORDER_SOURCES = ['MANUAL', 'QUOTE', 'REQUEST', 'REPLENISHMENT'] as const;
export type PurchaseOrderSource = (typeof PURCHASE_ORDER_SOURCES)[number];

export interface PurchaseOrderLineResponse {
    /** Generado en origen (UUID): la nube o la computadora que la capturó. */
    readonly id: string;
    /** `null` en un renglón sin producto (un servicio pedido al proveedor). */
    readonly productId: string | null;
    readonly productName: string;
    readonly productCode: string;
    /** En la unidad de compra, como se le pide al proveedor (2 bultos). */
    readonly quantity: number;
    readonly unitName: string | null;
    readonly unitFactor: number;
    /** El precio pactado por esa unidad. */
    readonly unitCost: number;
    readonly discountPercent: number;
    /** Fracción 0-1 (0.16 = 16 %). */
    readonly taxPercent: number;
    readonly subtotalAmount: number;
    readonly discountAmount: number;
    readonly taxAmount: number;
    readonly totalAmount: number;
}

/** Una compra que salió de la orden, para la zona «Compras que salieron». */
export interface CompraDeLaOrdenResponse {
    readonly purchaseId: string;
    readonly purchaseNumber: string;
    readonly status: 'DRAFT' | 'ACTIVE' | 'CANCELLED';
    readonly totalAmount: number;
    readonly receivedAt: string | null;
    readonly invoiceUuid: string | null;
    readonly invoiceFolio: string | null;
}

export interface PurchaseOrderResponse {
    readonly id: string;
    /** `OC-00001` en la nube; `OC-T2-00001` si nació en una computadora. */
    readonly orderNumber: string;
    /** Lo guardado. */
    readonly status: PurchaseOrderStatus;
    /** Lo que se enseña: derivado con `avanceDeLaOrden`. */
    readonly estado: EstadoDeLaOrden;

    readonly supplierId: string;
    readonly supplierName: string;
    readonly warehouseId: string;
    readonly locationId: string | null;
    readonly companyId?: string | null;
    readonly currency: string;
    /** La fecha en que el proveedor prometió entregar (civil, `AAAA-MM-DD`). Atrasada = pasó y hay algo por llegar. */
    readonly expectedDate: string | null;
    readonly notes: string | null;

    readonly source: PurchaseOrderSource;
    /** La cotización o la solicitud de donde salió. */
    readonly sourceId: string | null;

    readonly subtotalAmount: number;
    readonly discountAmount: number;
    readonly taxAmount: number;
    readonly totalAmount: number;

    readonly sentAt: string | null;
    /** OC-6: se cerró a mano con faltante. Lo que falta deja de estar «en camino». */
    readonly closedAt: string | null;
    readonly closeReason: string | null;
    readonly cancelledAt: string | null;
    readonly cancellationReason: string | null;

    readonly createdAt: string;
    /** La computadora donde nació, si no fue en la nube. */
    readonly deviceId: string | null;
    /** Concurrencia optimista: editar, enviar, cerrar y cancelar la piden. */
    readonly version: number;

    readonly lines: readonly PurchaseOrderLineResponse[];
    readonly compras: readonly CompraDeLaOrdenResponse[];
    readonly avance: AvanceDeLaOrden;
    /**
     * C7 · Lo que se le pagó por adelantado a cuenta de esta orden: el total entregado y lo que
     * todavía no se aplica a ninguna compra. Ausente en respuestas que no lo calculan.
     */
    readonly anticipos?: { readonly pagado: number; readonly porAplicar: number };
}

export interface GetPurchaseOrdersResponse {
    readonly items: readonly PurchaseOrderResponse[];
    readonly total: number;
    /** Las cifras de arriba de la lista, del filtro entero. */
    readonly porLlegar: number;
    readonly atrasadas: number;
    readonly borradores: number;
}

/**
 * La orden tal como viaja por sync (`entityType: 'purchase-order'`). Es la orden guardada, sin lo
 * derivado: el estado, el avance y las compras los calcula cada punta con `avanceDeLaOrden`.
 */
export type PurchaseOrderSyncDto = Omit<PurchaseOrderResponse, 'estado' | 'avance' | 'compras'> & {
    readonly updatedAt: string;
};
