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
    /** De esas, las de hace más de 30 días: entregado hace un mes y sin factura. */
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
