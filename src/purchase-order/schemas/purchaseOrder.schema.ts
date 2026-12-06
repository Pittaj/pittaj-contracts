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
    /**
     * C7 · La moneda en que se pide (ISO 4217). Los costos de los renglones van en ella; la compra
     * que nazca de la orden se registra en pesos al tipo de cambio de su fecha.
     */
    currency: z
        .string()
        .trim()
        .transform((v) => v.toUpperCase())
        .pipe(z.string().regex(/^[A-Z]{3}$/, { message: 'Moneda con tres letras: MXN, USD, EUR…' }))
        // Sin default: al crear, omitida es MXN; al editar, omitida deja la que tenía.
        .optional(),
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

/**
 * C7 · POST /api/purchases/orders/:id/email — se le manda la orden al proveedor por correo. No cambia
 * la orden: «Enviar» (borrador → enviada) es otro acto. Responder el correo le llega al negocio.
 */
export const emailPurchaseOrderSchema = z
    .object({
        to: z.string().trim().email({ message: 'Escribe un correo válido' }).max(254),
        /** Unas líneas de quien la manda, arriba de la orden. */
        mensaje: z.string().trim().max(1000).nullish(),
    })
    .strict();
export type EmailPurchaseOrderInput = z.infer<typeof emailPurchaseOrderSchema>;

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

/**
 * POST /api/purchases/orders/:id/purchases — la compra nace de la orden (OC-4).
 *
 * - «Recibir lo que llegó» (`recibir: true`): la compra nace con lo que llegó y su recepción.
 * - «Llegó un CFDI» (`recibir: false` con `invoice`): la compra nace con el CFDI y queda por recibir.
 *
 * Los ids los genera quien llama: reintentar con los mismos retoma donde quedó (la compra ya creada
 * no se duplica y la entrega ya aplicada no se aplica dos veces).
 */
export const purchaseFromOrderSchema = z
    .object({
        purchaseId: z.string().uuid({ message: MSG.UUID }),
        /** El id de la recepción, si se recibe. */
        receptionId: z.string().uuid({ message: MSG.UUID }).optional(),
        recibir: z.boolean().default(true),
        remittance: z.string().trim().max(60).nullish(),
        invoice: z
            .object({
                uuid: z.string().trim().max(50).nullish(),
                folio: z.string().trim().max(60).nullish(),
                date: fechaCivilEntranteSchema.nullish(),
                paymentMethod: z.enum(['PUE', 'PPD']).nullish(),
                paymentForm: z.string().trim().max(3).nullish(),
            })
            .strict()
            .nullish(),
        lines: z
            .array(z.object({ purchaseOrderLineId: z.string().uuid({ message: MSG.UUID }), quantity: z.number().positive({ message: MSG.QTY }) }).strict())
            .min(1, { message: MSG.LINES }),
        /**
         * C7 · Pesos por unidad de la moneda de la orden, si no es en pesos: la compra se registra en
         * pesos a este tipo de cambio y guarda el importe original. La pantalla lo propone desde
         * Monedas (`tipoDeCambioAl`) y se puede corregir; sin él, la compra no nace (no se inventa).
         */
        exchangeRate: z.number().positive({ message: 'El tipo de cambio va en positivo' }).max(1_000_000).nullish(),
        /** OC-6 al mismo tiempo: lo que no llegó ya no se espera. */
        cerrarConFaltante: z.object({ reason: z.string().trim().min(1, { message: MSG.REASON }).max(500) }).strict().nullish(),
    })
    .strict()
    .refine((v) => !v.recibir || !!v.receptionId, { message: 'Para recibir hace falta el id de la recepción', path: ['receptionId'] })
    .refine((v) => v.recibir || !!(v.invoice?.uuid || v.invoice?.folio), { message: 'Sin recibir, la compra nace con su CFDI: indica el UUID o el folio', path: ['invoice'] });
export type PurchaseFromOrderInput = z.infer<typeof purchaseFromOrderSchema>;
