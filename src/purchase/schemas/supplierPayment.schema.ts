/**
 * @fileoverview Lo que se acepta al registrar y consultar pagos a proveedor.
 */

import { z } from 'zod';
import { FORMAS_DE_PAGO, ORIGENES_DE_PAGO, TIPOS_DE_DOCUMENTO_PAGABLE } from '../cuentasPorPagar.js';

const aplicacionSchema = z
    .object({
        documentType: z.enum(TIPOS_DE_DOCUMENTO_PAGABLE),
        documentId: z.string().uuid(),
        /** Folio con el que se aplica. Snapshot: el documento puede cambiar de folio al sincronizar. */
        documentNumber: z.string().trim().min(1).max(50),
        amount: z.number().positive(),
        /**
         * C7 · Pago en divisa de una compra en divisa: lo que costó de más (+, pérdida cambiaria) o de
         * menos (−, utilidad) en pesos, porque el tipo de cambio del pago no es el de la compra.
         * `amount` es lo que baja la deuda; `amount + exchangeDifference` es lo que salió del pago.
         * Ver `diferenciaCambiaria`.
         */
        exchangeDifference: z.number().min(-99_999_999).max(99_999_999).optional(),
    })
    .strict();

export const registrarPagoSchema = z.object({
    /** Id generado por el cliente: identidad en origen, hace el POST reintentable. */
    id: z.string().uuid(),
    supplierId: z.string().uuid(),
    supplierName: z.string().trim().min(1).max(200),
    paidAt: z.string().datetime(),
    amount: z.number().positive(),
    currency: z.string().trim().length(3).optional(),
    paymentForm: z.enum(FORMAS_DE_PAGO).optional(),
    reference: z.string().trim().max(100).nullish(),
    origin: z.enum(ORIGENES_DE_PAGO).optional(),
    bankAccountId: z.string().uuid().nullish(),
    /**
     * Sesión de caja de la que salió el efectivo.
     *
     * Va aquí y no se deduce: pagar al proveedor del cajón sin reflejarlo en el corte es lo que
     * hace que el arqueo no cuadre al final del día.
     */
    posSessionId: z.string().uuid().nullish(),
    notes: z.string().trim().max(500).nullish(),
    /**
     * A qué documentos se aplica. Puede ir vacío: eso es un anticipo, y se aplica después.
     */
    applications: z.array(aplicacionSchema).max(50).optional(),
    /**
     * C7 · El anticipo es de esta orden de compra: se aplica solo a las compras que nazcan de ella.
     * Referencia blanda: el pago no manda sobre la orden.
     */
    purchaseOrderId: z.string().uuid().nullish(),
    /** C7 · Lo que se pagó en otra moneda (`amount` sigue siendo lo que salió en pesos). */
    foreignCurrency: z.string().trim().regex(/^[A-Za-z]{3}$/).nullish(),
    foreignAmount: z.number().positive().max(99_999_999).nullish(),
});

/**
 * C7 · POST /api/purchases/supplier-payments/:id/apply — lo que quedó sin aplicar de un pago (el
 * anticipo, el saldo a favor) se reparte después entre documentos. Nunca más de lo que sobra.
 */
export const aplicarPagoSchema = z
    .object({
        version: z.number().int().min(1),
        applications: z.array(aplicacionSchema).min(1).max(50),
    })
    .strict();
export type AplicarPagoRequest = z.infer<typeof aplicarPagoSchema>;

export const revertirPagoSchema = z.object({
    /** Obligatorio: sin motivo, dentro de un mes nadie sabrá qué pasó con ese dinero. */
    reason: z.string().trim().min(1).max(500),
});

export const conciliarPagoSchema = z.object({
    bankTransactionId: z.string().uuid(),
});

export const getPagosSchema = z.object({
    supplierId: z.string().uuid().optional(),
    desde: z.string().datetime().optional(),
    hasta: z.string().datetime().optional(),
    incluirRevertidos: z.coerce.boolean().optional(),
    limit: z.coerce.number().int().min(1).max(200).default(50),
    offset: z.coerce.number().int().min(0).default(0),
});

export const getCuentasPorPagarSchema = z.object({
    supplierId: z.string().uuid().optional(),
    soloVencidas: z.coerce.boolean().optional(),
    limit: z.coerce.number().int().min(1).max(500).default(100),
    offset: z.coerce.number().int().min(0).default(0),
});

/**
 * (2026-12-22) La antigüedad de saldos **al cierre de un día** (`YYYY-MM-DD`). Sin `al`, la de hoy.
 * Las dos plataformas la calculan igual: compras, notas y pagos hasta ese día, y los días de atraso
 * contados hasta él.
 */
export const getAntiguedadSchema = z.object({
    al: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha va como AAAA-MM-DD')
        .optional(),
});

export type RegistrarPagoRequest = z.infer<typeof registrarPagoSchema>;
export type RevertirPagoRequest = z.infer<typeof revertirPagoSchema>;
export type GetPagosQuery = z.infer<typeof getPagosSchema>;
export type GetCuentasPorPagarQuery = z.infer<typeof getCuentasPorPagarSchema>;
export type GetAntiguedadQuery = z.infer<typeof getAntiguedadSchema>;
