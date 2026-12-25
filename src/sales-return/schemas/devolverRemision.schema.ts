/**
 * @fileoverview V7 de plan-ventas-completa · Devolver contra una remisión.
 * @module Contracts/SalesReturn/Schemas
 *
 * `POST /api/sales-returns/de-remision`. La devolución se resuelve `ACCOUNT`: no sale dinero, baja lo
 * que el cliente debe por esa remisión (o por su factura). El `id` lo pone quien captura, así que un
 * reintento devuelve la misma devolución.
 */
import { z } from 'zod';

export const devolverRemisionSchema = z.object({
    id: z.string().uuid().optional(),
    deliveryId: z.string().uuid(),
    lines: z
        .array(z.object({ deliveryLineId: z.string().uuid(), quantity: z.number().positive() }))
        .min(1, 'Pon cuánto se devuelve de al menos un renglón.')
        .max(200),
    reason: z.string().max(200).default(''),
});

export type DevolverRemisionBody = z.infer<typeof devolverRemisionSchema>;
