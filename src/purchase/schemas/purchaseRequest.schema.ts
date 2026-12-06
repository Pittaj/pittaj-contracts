/**
 * @fileoverview Peticiones de las sucursales.
 * @module Contracts/Purchase/Schemas/PurchaseRequest
 */

import { z } from 'zod';

export const getPurchaseRequestsSchema = z.object({
    /** Sin filtro = las pendientes, que es la pregunta de la pantalla. */
    status: z.enum(['BORRADOR', 'PENDIENTE', 'ATENDIDA', 'RECHAZADA']).optional(),
    locationId: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(300).optional().default(100),
    /** Desde qué fila (paginación; la lista se carga sola al bajar). */
    offset: z.coerce.number().int().min(0).optional().default(0),
});

export const createPurchaseRequestSchema = z.object({
    /** Id generado por el cliente: identidad en origen, hace el POST reintentable. */
    id: z.string().uuid('Id de petición inválido'),
    /** Desde qué sucursal se pide. */
    locationId: z.string().uuid().nullish(),
    locationName: z.string().trim().max(200).nullish(),
    /** «ya no tenemos nada». Opcional, pero es lo que explica la urgencia. */
    note: z.string().trim().max(1000).nullish(),
    /**
     * Guardarla a medias: nace `BORRADOR` y no cuenta como pendiente hasta que se envía
     * (`POST /:id/send`). Sin esto, nace `PENDIENTE` de una vez, que es el camino corto.
     */
    draft: z.boolean().optional(),
    lines: z
        .array(
            z
                .object({
                    productId: z.string().uuid(),
                    productName: z.string().trim().min(1).max(200),
                    quantity: z.number().positive('Pedir cero no es pedir'),
                })
                .strict()
        )
        .min(1, 'Una petición sin renglones no pide nada')
        .max(100),
});

/** PUT /api/purchases/requests/:id — solo en borrador: lo que aún se puede cambiar. */
export const updatePurchaseRequestSchema = z.object({
    locationId: z.string().uuid().nullish(),
    locationName: z.string().trim().max(200).nullish(),
    note: z.string().trim().max(1000).nullish(),
    lines: z
        .array(
            z
                .object({
                    productId: z.string().uuid(),
                    productName: z.string().trim().min(1).max(200),
                    quantity: z.number().positive('Pedir cero no es pedir'),
                })
                .strict()
        )
        .min(1, 'Una petición sin renglones no pide nada')
        .max(100),
    version: z.number().int().min(1),
});

/** POST /api/purchases/requests/:id/send — el borrador pasa a pendiente. */
export const sendPurchaseRequestSchema = z.object({
    version: z.number().int().min(1),
});

export const purchaseRequestIdParamSchema = z.object({
    id: z.string().uuid('Id de solicitud inválido'),
});

/**
 * POST /api/purchases/requests/:id/resolve-with-purchase — se atendió comprando.
 *
 * NO crea la compra: la crea el alta de siempre (`POST /api/purchases`), y aquí solo se enlaza.
 * Dos caminos para el mismo hecho son la forma de BUG-028. El folio lo lee el servidor de la
 * compra; el cliente no lo repite.
 */
export const resolveWithPurchaseSchema = z
    .object({
        purchaseId: z.string().uuid('Compra inválida').optional(),
        /** C5 · Con «Pedir a proveedores», la solicitud se atiende con una orden de compra. */
        purchaseOrderId: z.string().uuid('Orden inválida').optional(),
    })
    .refine((b) => Boolean(b.purchaseId) !== Boolean(b.purchaseOrderId), { message: 'Elige una compra o una orden, no las dos.' });

export const rejectPurchaseRequestSchema = z.object({
    /**
     * Por qué no se surte. **Obligatorio.**
     *
     * Quien pidió merece saber por qué no llegó, y sin eso vuelve a pedirlo la semana siguiente.
     */
    reason: z.string().trim().min(1, 'Di por qué no se surte').max(1000),
});

export const resolveWithTransferSchema = z.object({
    /** De qué bodega sale la mercancía. */
    fromWarehouseId: z.string().uuid('Bodega de origen inválida'),
    /** A cuál entra: la de quien pidió. */
    toWarehouseId: z.string().uuid('Bodega de destino inválida'),
    /**
     * Qué se traspasa y cuánto.
     *
     * Se manda explícito y no se deduce de los renglones: casi siempre se manda **lo que hay**, no
     * lo que se pidió, y obligar a mandar todo o nada dejaría la petición esperando por completo
     * cuando podía resolverse a medias hoy mismo.
     */
    lines: z
        .array(
            z.object({ productId: z.string().uuid(), quantity: z.number().positive() }).strict()
        )
        .min(1),
    /**
     * Desde el 2026-09-19 esto arma un traspaso (`TR-…`) en Inventario en vez de mover al instante.
     * `send` lo envía de una vez (la mercancía ya sale); por defecto queda en borrador para que
     * quien lo empaque lo envíe desde Traspasos.
     */
    send: z.boolean().optional().default(false),
    actorName: z.string().trim().max(200).nullish(),
});

export type GetPurchaseRequestsQuery = z.infer<typeof getPurchaseRequestsSchema>;
export type CreatePurchaseRequestRequest = z.infer<typeof createPurchaseRequestSchema>;
export type UpdatePurchaseRequestRequest = z.infer<typeof updatePurchaseRequestSchema>;
export type SendPurchaseRequestRequest = z.infer<typeof sendPurchaseRequestSchema>;
export type RejectPurchaseRequestRequest = z.infer<typeof rejectPurchaseRequestSchema>;
export type ResolveWithPurchaseRequest = z.infer<typeof resolveWithPurchaseSchema>;
export type ResolveWithTransferRequest = z.infer<typeof resolveWithTransferSchema>;
