/**
 * @fileoverview Alta, edición y actos de la orden de compra.
 * @module Contracts/PurchaseOrder/Schemas
 *
 * Como la compra: los importes **no se aceptan como entrada**, los deriva quien guarda con
 * `calculateLineAmounts`. Los ids se generan en origen (UUID) para que la orden nazca igual en la
 * nube que en una computadora sin internet; lo editable lleva `version`.
 */
import { z } from 'zod';
import { fechaCivilEntranteSchema } from '../../shared/fechas.js';
import { PURCHASE_ORDER_SOURCES } from '../responses/PurchaseOrderResponse.js';
import { ESTADOS_DE_LA_ORDEN } from '../avanceDeLaOrden.js';

const MSG = {
    UUID: 'El ID debe ser un UUID válido',
    SUPPLIER: 'Elige a quién le pides',
    WAREHOUSE: 'Indica a qué bodega llegará la mercancía',
    NAME: 'El renglón necesita un producto o una descripción',
    QTY: 'La cantidad debe ser mayor que cero',
    COST: 'El precio no puede ser negativo',
    DISCOUNT: 'El descuento va de 0 a 100',
    TAX: 'El impuesto es una fracción entre 0 y 1 (0.16 = 16 %)',
    FACTOR: 'El factor de la unidad debe ser mayor que cero',
    LINES: 'La orden necesita al menos un renglón',
    REASON: 'Indica el motivo',
} as const;

const version = z.number().int().min(1);

export const purchaseOrderLineInputSchema = z
    .object({
        id: z.string().uuid({ message: MSG.UUID }).optional(),
        productId: z.string().uuid({ message: MSG.UUID }).nullish(),
        productName: z.string().trim().min(1, { message: MSG.NAME }).max(200),
        productCode: z.string().trim().max(20).optional().default(''),
        quantity: z.number().positive({ message: MSG.QTY }),
        unitName: z.string().trim().max(30).nullish(),
        unitFactor: z.number().positive({ message: MSG.FACTOR }).optional().default(1),
        unitCost: z.number().min(0, { message: MSG.COST }),
        discountPercent: z.number().min(0, { message: MSG.DISCOUNT }).max(100, { message: MSG.DISCOUNT }).optional().default(0),
        taxPercent: z.number().min(0, { message: MSG.TAX }).max(1, { message: MSG.TAX }).optional().default(0),
    })
    .strict();
export type PurchaseOrderLineInput = z.infer<typeof purchaseOrderLineInputSchema>;

const cabecera = {
    supplierId: z.string().uuid({ message: MSG.SUPPLIER }),
    /** Snapshot del nombre al pedirle, como en la compra. */
    supplierName: z.string().trim().min(1, { message: MSG.SUPPLIER }).max(200),
    warehouseId: z.string().uuid({ message: MSG.WAREHOUSE }),
    /** La sucursal de la bodega: por donde se parte el alcance. */
    locationId: z.string().uuid().nullish(),
    /** La empresa, si el negocio tiene varias. La resuelve quien guarda si no viene. */
    companyId: z.string().uuid().nullish(),
    expectedDate: fechaCivilEntranteSchema.nullish(),
    notes: z.string().trim().max(1000).nullish(),
    lines: z.array(purchaseOrderLineInputSchema).min(1, { message: MSG.LINES }).max(500),
};

/** POST /api/purchases/orders — nace en borrador. */
export const createPurchaseOrderSchema = z
    .object({
        /** Generado en origen (patrón de la casa, sync-ready). El folio lo asigna quien guarda. */
        id: z.string().uuid({ message: MSG.UUID }),
        ...cabecera,
        source: z.enum(PURCHASE_ORDER_SOURCES).optional().default('MANUAL'),
        sourceId: z.string().uuid({ message: MSG.UUID }).nullish(),
        /** «Enviar» al crear: nace enviada en vez de borrador. */
        enviar: z.boolean().optional().default(false),
    })
    .strict();
export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;

/** PUT /api/purchases/orders/:id — solo en borrador. */
export const updatePurchaseOrderSchema = z.object({ ...cabecera, version }).strict();
export type UpdatePurchaseOrderInput = z.infer<typeof updatePurchaseOrderSchema>;

/** POST /api/purchases/orders/:id/send */
export const sendPurchaseOrderSchema = z.object({ version }).strict();

/** POST /api/purchases/orders/:id/close — OC-6: cerrar con faltante. */
export const closePurchaseOrderSchema = z
    .object({ version, reason: z.string().trim().min(1, { message: MSG.REASON }).max(500) })
    .strict();

/** POST /api/purchases/orders/:id/cancel — solo si ninguna compra salió de ella. */
export const cancelPurchaseOrderSchema = z
    .object({ version, reason: z.string().trim().min(1, { message: MSG.REASON }).max(500) })
    .strict();

/** POST /api/purchases/orders/:id/reopen — deshace «cerrar con faltante». */
export const reopenPurchaseOrderSchema = z.object({ version }).strict();

/** GET /api/purchases/orders */
export const getPurchaseOrdersSchema = z
    .object({
        estado: z.enum(ESTADOS_DE_LA_ORDEN).optional(),
        /** «Por llegar»: enviadas y en curso con algo por llegar. */
        porLlegar: z.coerce.boolean().optional(),
        supplierId: z.string().uuid().optional(),
        search: z.string().trim().max(100).optional(),
        limit: z.coerce.number().int().min(1).max(500).optional().default(50),
        offset: z.coerce.number().int().min(0).optional().default(0),
    })
    .strict();
export type GetPurchaseOrdersQuery = z.infer<typeof getPurchaseOrdersSchema>;
