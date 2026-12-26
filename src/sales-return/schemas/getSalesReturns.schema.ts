/**
 * @fileoverview Zod schema para query params del listado de devoluciones.
 * @module Contracts/SalesReturn
 *
 * GET /api/sales-returns — lista paginada (orden por creación desc) con filtro opcional
 * de resolución (CASH/CREDIT_NOTE). Espejo (lectura) de la lista de Devoluciones del desktop.
 */

import { z } from 'zod';
import { RETURN_RESOLUTIONS } from '../primitives/salesReturnPrimitives.js';

/** Query params de GET /api/sales-returns. */
export const getSalesReturnsSchema = z.object({
    resolution: z.enum(RETURN_RESOLUTIONS).optional(),
    /** C0 de plan-caja-sin-salir · Solo las de este turno (sesión de caja). */
    sessionId: z.string().optional(),
    /** Tanda E · Desde (inclusive) y hasta (exclusive), en ISO. La web manda días locales completos. */
    from: z.string().datetime({ offset: true }).optional(),
    to: z.string().datetime({ offset: true }).optional(),
    /** Tanda E · Busca en el folio y el motivo, como la lista del escritorio. */
    q: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
});

export type GetSalesReturnsQuery = z.infer<typeof getSalesReturnsSchema>;
