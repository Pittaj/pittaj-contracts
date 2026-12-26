/**
 * @fileoverview V5 de plan-ventas-completa · Surtir (registrar una remisión), cancelarla y la lista de
 * Remisiones con sus cifras. La regla está en `constants/remision.ts`.
 */
import { z } from 'zod';
import type { SalesDeliveryPrimitives } from '../constants/remision.js';

const cantidad = z.number().positive('La cantidad debe ser mayor que cero').max(99_999);

/** Un renglón que sale. Del pedido: basta su renglón y la cantidad. Suelta: el producto y el precio. */
export const renglonDeRemisionSchema = z.object({
    id: z.string().uuid().optional(),
    orderLineId: z.string().uuid().nullable().optional(),
    productId: z.string().min(1).optional(),
    productName: z.string().trim().min(1).max(200).optional(),
    productCode: z.string().trim().max(100).nullable().optional(),
    quantity: cantidad,
    unitPriceAmount: z.number().min(0).optional(),
    discountPercent: z.number().min(0).max(100).optional(),
    taxPercent: z.number().min(0).max(100).optional(),
    taxIncluded: z.boolean().optional(),
});

/**
 * POST /api/sales-deliveries — surtir. Con `salesOrderId`, los renglones salen del pedido (precio,
 * impuesto y cliente los pone el pedido; no se surte más de lo pendiente). Sin él, es una remisión
 * suelta y lleva cliente y precio.
 */
export const surtirSchema = z
    .object({
        /** Id generado en origen (sync-ready): reintentar el mismo no duplica. */
        id: z.string().uuid().optional(),
        salesOrderId: z.string().uuid().nullable().optional(),
        /** La versión del pedido que se vio al surtir (concurrencia optimista). */
        orderVersion: z.number().int().min(1).optional(),
        customerId: z.string().uuid().optional(),
        locationId: z.string().uuid().optional(),
        warehouseId: z.string().uuid().optional(),
        deliveredAt: z.string().datetime({ offset: true }).optional(),
        receivedBy: z.string().trim().max(150).nullable().optional(),
        notes: z.string().trim().max(500).nullable().optional(),
        lines: z.array(renglonDeRemisionSchema).min(1, 'Una remisión necesita al menos un renglón').max(200),
    })
    .superRefine((v, ctx) => {
        if (v.salesOrderId) {
            v.lines.forEach((l, i) => {
                if (!l.orderLineId) ctx.addIssue({ code: 'custom', path: ['lines', i, 'orderLineId'], message: 'Di qué renglón del pedido sale' });
            });
            return;
        }
        if (!v.customerId) ctx.addIssue({ code: 'custom', path: ['customerId'], message: 'Una remisión suelta necesita cliente' });
        v.lines.forEach((l, i) => {
            if (!l.productId || !l.productName || l.unitPriceAmount === undefined) {
                ctx.addIssue({ code: 'custom', path: ['lines', i], message: 'Un renglón suelto necesita producto y precio' });
            }
        });
    });
export type SurtirInput = z.infer<typeof surtirSchema>;

/** POST /api/sales-deliveries/:id/cancel — regresa la mercancía y recalcula el avance. */
export const cancelarRemisionSchema = z.object({
    expectedVersion: z.number().int().min(1),
    reason: z.string().trim().max(500).nullable().optional(),
});
export type CancelarRemisionInput = z.infer<typeof cancelarRemisionSchema>;

export const VISTAS_DE_REMISIONES = ['por-facturar', 'facturadas', 'canceladas', 'todas'] as const;
export type VistaDeRemisiones = (typeof VISTAS_DE_REMISIONES)[number];

export const listaDeRemisionesSchema = z.object({
    vista: z.enum(VISTAS_DE_REMISIONES).optional().default('por-facturar'),
    search: z.string().trim().max(100).optional(),
    customerId: z.string().uuid().optional(),
    salesOrderId: z.string().uuid().optional(),
    offset: z.coerce.number().int().min(0).optional().default(0),
    limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});
export type ListaDeRemisionesQuery = z.infer<typeof listaDeRemisionesSchema>;

export interface RemisionDeLaLista extends SalesDeliveryPrimitives {
    readonly customerName: string | null;
}

/** Las cifras de arriba, sobre todo el negocio. */
export interface CifrasDeRemisiones {
    /** Remisiones vivas sin factura: lo que el cliente debe por lo entregado (V-4). */
    readonly porFacturar: number;
    readonly importePorFacturar: number;
    /** De esas, las de hace más de `diasDeVieja` días sin factura (30 por omisión; `sales.deliveries.staleAfterDays`). */
    readonly viejasSinFacturar: number;
}

export const DIAS_DE_REMISION_VIEJA = 30;

export interface ListaDeRemisionesResponse {
    readonly items: RemisionDeLaLista[];
    readonly total: number;
    readonly cifras: CifrasDeRemisiones;
}

/** El filtro de cada pestaña, el mismo en la nube y en el escritorio. */
export function remisionEntraEnLaVista(vista: VistaDeRemisiones, r: Pick<SalesDeliveryPrimitives, 'status' | 'directSaleId'>): boolean {
    switch (vista) {
        case 'por-facturar': return r.status === 'ACTIVE' && !r.directSaleId;
        case 'facturadas': return r.status === 'ACTIVE' && !!r.directSaleId;
        case 'canceladas': return r.status === 'CANCELLED';
        case 'todas': return true;
    }
}

// ─── V6 · Facturar remisiones ───────────────────────────────────────────────

/**
 * V-5 de plan-ventas-completa · Facturar una o varias remisiones: la factura es la venta sin caja que
 * ya existe (`direct_sales`), con los renglones de lo que salió. La deuda pasa de la remisión a la
 * factura, no se suma: la remisión facturada lleva `directSaleId` y deja de deberse.
 *
 * Se emite en la nube desde las dos puntas, como toda venta sin caja (folio, póliza y CFDI son de la
 * nube). `id` es la identidad en origen: el reintento devuelve la misma factura.
 */
export const facturarRemisionesSchema = z.object({
    id: z.string().uuid().optional(),
    deliveryIds: z.array(z.string().uuid()).min(1, 'Elige al menos una remisión').max(100),
    /** Fecha de la factura, civil. Sin ella, hoy en la zona de la sucursal. */
    issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    reference: z.string().trim().max(100).nullish(),
    notes: z.string().max(2000).nullish(),
});
export type FacturarRemisionesInput = z.infer<typeof facturarRemisionesSchema>;

/**
 * Por qué estas remisiones no se pueden facturar juntas, o `null` si sí. Una factura es de un
 * cliente y de una sucursal (de la sucursal sale la empresa que factura), y solo ampara lo vivo que
 * todavía no se facturó. Espejo en C#: `FacturaDeRemisiones.Problema`.
 */
export function problemaParaFacturar(
    remisiones: ReadonlyArray<Pick<SalesDeliveryPrimitives, 'deliveryNumber' | 'status' | 'directSaleId' | 'customerId' | 'locationId'>>,
): string | null {
    if (remisiones.length === 0) return 'Elige al menos una remisión.';
    const muerta = remisiones.find((r) => r.status !== 'ACTIVE');
    if (muerta) return `La remisión ${muerta.deliveryNumber} está cancelada.`;
    const facturada = remisiones.find((r) => r.directSaleId);
    if (facturada) return `La remisión ${facturada.deliveryNumber} ya está facturada.`;
    if (new Set(remisiones.map((r) => r.customerId)).size > 1) return 'Una factura es de un solo cliente: las remisiones son de clientes distintos.';
    if (new Set(remisiones.map((r) => r.locationId)).size > 1) return 'Una factura es de una sola sucursal: las remisiones salieron de sucursales distintas.';
    return null;
}
