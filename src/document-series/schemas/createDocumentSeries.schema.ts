/**
 * @fileoverview Zod schemas para crear/actualizar series de documentos.
 *
 * Réplica del dominio desktop (Pittaj.Domain/Numbering/DocumentSeries):
 * - serie: prefijo ≤10 chars (el backend normaliza a MAYÚSCULAS)
 * - format: plantilla que DEBE contener "{folio" (ej. "TKT-{serie}-{folio:00000}")
 * - docType y folio inicial son INMUTABLES tras la creación
 * - las series no se eliminan: se desactivan
 *
 * @module Contracts/DocumentSeries
 */

import { z } from 'zod';

/** Tipos de documento (enum del dominio desktop DocumentType). */
export const DOCUMENT_TYPES = [
    'TICKET',
    'INVOICE',
    'CREDIT_NOTE',
    'PAYMENT',
    'RECEIPT',
    'TRANSFER',
    'ADJUSTMENT',
    'QUOTE',
    'ORDER',
    /** C7 · El folio de una compra (`CW-#####` / `CS1-#####` si no hay serie). */
    'PURCHASE',
    /** C7 · El folio de una orden de compra (`OC-#####` / `OC-{equipo}-#####` si no hay serie). */
    'PURCHASE_ORDER',
    /** V5 de plan-ventas-completa · El folio de una remisión (`REM-#####` / `REM-{equipo}-#####` si no hay serie). */
    'DELIVERY',
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/**
 * C7 · Compras y órdenes de compra: **dónde** se puede configurar su serie, y por qué solo ahí.
 *
 * ADR-018: cada serie, un solo asignador. La nube folia lo que nace en la web sobre la serie
 * **GLOBAL** («Toda la web»); cada computadora folia lo suyo sin red sobre la serie **de su caja**
 * (`BY_REGISTER`, la clave es la caja atada al equipo). Una serie por sucursal la tomarían a la vez la
 * web y las computadoras de esa sucursal, así que para estos dos tipos no se admite.
 *
 * La serie de una caja **se crea desde esa computadora**, con el nombre de serie de la caja (único
 * por cuenta, `serieDeCaja`), y su formato lleva `{serie}`: dos cajas sin red nunca dan el mismo folio.
 * La web solo crea la de toda la web.
 *
 * Sin serie activa, cada punta sigue con el folio de siempre: la serie es para quien quiera otro
 * prefijo u otro número de arranque, no un requisito.
 */
export const TIPOS_DE_SERIE_DE_COMPRAS = ['PURCHASE', 'PURCHASE_ORDER'] as const satisfies readonly DocumentType[];

export function esSerieDeCompras(t: string): boolean {
    return (TIPOS_DE_SERIE_DE_COMPRAS as readonly string[]).includes(t);
}

/**
 * V2 de plan-ventas-completa · Las series que, como las de compras, tienen **un solo asignador**:
 * compras, órdenes de compra, cotizaciones (`QUOTE`, `COT-`), pedidos de cliente (`ORDER`, `PED-`) y
 * remisiones (`DELIVERY`, `REM-`, V5).
 * La web folia la GLOBAL; cada computadora, la de su caja con `{serie}` en el formato. Una serie por
 * sucursal la tomarían a la vez la web y las cajas de esa sucursal.
 */
export const TIPOS_DE_SERIE_DE_UN_ASIGNADOR = [...TIPOS_DE_SERIE_DE_COMPRAS, 'QUOTE', 'ORDER', 'DELIVERY'] as const satisfies readonly DocumentType[];

export function esSerieDeUnAsignador(t: string): boolean {
    return (TIPOS_DE_SERIE_DE_UN_ASIGNADOR as readonly string[]).includes(t);
}

/**
 * Los comprobantes que timbra el PAC (factura y complemento de pago). Su serie y su folio NO salen
 * de Series y folios: salen de Fiscal › Configuración de emisión (`cfdi.series` / `cfdi.folio`),
 * el único lugar donde se configura lo del SAT. Una serie de estos tipos aquí no la usaría nadie,
 * así que ya no se crean.
 *
 * `CREDIT_NOTE` NO está: es la nota de crédito INTERNA de una devolución (saldo a favor), y su
 * folio `NC-…` sí sale de aquí (`CreditNoteIssuer`).
 */
export const TIPOS_DE_SERIE_FISCALES = ['INVOICE', 'PAYMENT'] as const satisfies readonly DocumentType[];

/** Los documentos internos cuya numeración sí se configura en Series y folios. */
export const TIPOS_DE_SERIE_INTERNOS = DOCUMENT_TYPES.filter(
    (t) => !(TIPOS_DE_SERIE_FISCALES as readonly string[]).includes(t)
) as readonly DocumentType[];

export function esSerieFiscal(t: string): boolean {
    return (TIPOS_DE_SERIE_FISCALES as readonly string[]).includes(t);
}

/** Alcances de la serie (enum SeriesScope). BY_REGISTER = una serie por caja (offline sin colisión). */
export const SERIES_SCOPES = ['GLOBAL', 'BY_REGISTER', 'BY_BRANCH'] as const;
export type SeriesScope = (typeof SERIES_SCOPES)[number];

const ERROR_MESSAGES = {
    ID_INVALID_UUID: 'El ID debe ser un UUID válido',
    DOC_TYPE_INVALID: 'Tipo de documento inválido',
    DOC_TYPE_FISCAL: 'La serie de facturas y complementos de pago se configura en Fiscal › Configuración de emisión',
    SERIE_REQUIRED: 'La serie es requerida',
    SERIE_TOO_LONG: 'La serie no puede exceder 10 caracteres',
    SCOPE_INVALID: 'Alcance inválido. Use: GLOBAL, BY_REGISTER o BY_BRANCH',
    SCOPE_KEY_TOO_LONG: 'La clave de alcance no puede exceder 100 caracteres',
    FORMAT_REQUIRED: 'El formato es requerido',
    FORMAT_TOO_LONG: 'El formato no puede exceder 100 caracteres',
    FORMAT_NEEDS_FOLIO: 'El formato debe contener el placeholder {folio}',
    START_FOLIO_MIN: 'El folio inicial debe ser 0 o mayor',
    SCOPE_DE_COMPRAS: 'Las compras, las órdenes de compra, las cotizaciones y los pedidos llevan una serie para toda la web o una por caja, no por sucursal',
    FORMATO_DE_CAJA_DE_COMPRAS: 'La serie de una caja tiene que llevar {serie} en el formato: es lo que impide que dos cajas emitan el mismo folio',
} as const;

const baseSeriesFields = {
    /** Prefijo de la serie (se normaliza a MAYÚSCULAS en el backend). */
    serie: z
        .string({ required_error: ERROR_MESSAGES.SERIE_REQUIRED })
        .trim()
        .min(1, { message: ERROR_MESSAGES.SERIE_REQUIRED })
        .max(10, { message: ERROR_MESSAGES.SERIE_TOO_LONG }),

    /** Alcance de la serie. */
    scope: z.enum(SERIES_SCOPES, { errorMap: () => ({ message: ERROR_MESSAGES.SCOPE_INVALID }) }),

    /** Clave del alcance (RegisterId/LocationId); null/omitida para GLOBAL. */
    scopeKey: z.string().trim().max(100, { message: ERROR_MESSAGES.SCOPE_KEY_TOO_LONG }).nullish(),

    /** Plantilla del folio, ej. "TKT-{serie}-{folio:00000}". */
    format: z
        .string({ required_error: ERROR_MESSAGES.FORMAT_REQUIRED })
        .trim()
        .min(1, { message: ERROR_MESSAGES.FORMAT_REQUIRED })
        .max(100, { message: ERROR_MESSAGES.FORMAT_TOO_LONG })
        .refine((f) => f.includes('{folio'), { message: ERROR_MESSAGES.FORMAT_NEEDS_FOLIO }),
};

/**
 * Schema para crear una serie.
 * El id lo genera el cliente (offline-first).
 */
export const createDocumentSeriesSchema = z
    .object({
        id: z.string().uuid({ message: ERROR_MESSAGES.ID_INVALID_UUID }),
        /** Tipo de documento (inmutable tras crear). */
        docType: z
            .enum(DOCUMENT_TYPES, { errorMap: () => ({ message: ERROR_MESSAGES.DOC_TYPE_INVALID }) })
            .refine((t) => !esSerieFiscal(t), { message: ERROR_MESSAGES.DOC_TYPE_FISCAL }),
        ...baseSeriesFields,
        /** Folio inicial (inmutable tras crear). */
        startFolio: z.number().int().min(0, { message: ERROR_MESSAGES.START_FOLIO_MIN }).optional().default(0),
    })
    .strict()
    .refine((v) => !esSerieDeUnAsignador(v.docType) || v.scope !== 'BY_BRANCH', {
        message: ERROR_MESSAGES.SCOPE_DE_COMPRAS,
        path: ['scope'],
    })
    .refine((v) => !esSerieDeUnAsignador(v.docType) || v.scope !== 'BY_REGISTER' || v.format.includes('{serie}'), {
        message: ERROR_MESSAGES.FORMATO_DE_CAJA_DE_COMPRAS,
        path: ['format'],
    });

export type CreateDocumentSeriesRequest = z.infer<typeof createDocumentSeriesSchema>;

/**
 * Schema para actualizar una serie.
 * Como en desktop, NO cambia docType ni folio (inmutables en edición).
 */
export const updateDocumentSeriesSchema = z
    .object({
        ...baseSeriesFields,
        /** Versión actual para optimistic locking. */
        version: z.number().int().min(1),
    })
    .strict();

export type UpdateDocumentSeriesRequest = z.infer<typeof updateDocumentSeriesSchema>;
