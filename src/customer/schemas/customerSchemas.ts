/**
 * @fileoverview Schemas Zod para validación HTTP del módulo Customer
 * @module infrastructure/api/schemas
 * @version 1.0.0
 */

import { z } from 'zod';
import { rfcOpcionalSchema } from '../../shared/rfcYRegimen.js';
import { CUSTOMER_CONSTANTS } from '../constants/index.js';
import { syncPushRequestSchema, syncPullRequestSchema } from '../../sync/index.js';
import { comercialDelClienteSchema } from '../condicionesComerciales.js';


const { LIMITS, TYPES, STATUSES } = CUSTOMER_CONSTANTS;

// ============================================================
// SUB-SCHEMAS
// ============================================================

/** Configuración de crédito del cliente */
const customerCreditConfigSchema = z.object({
    creditEnabled: z.boolean().default(false),
    // `null` = SIN TOPE. El `0` ya solo significa «no le fíes ni un peso», que es lo que cualquiera
    // lee al verlo. Por omisión `null` sería «sin tope» a quien no manda nada, así que el defecto
    // es `0`: quien no lo declara no está autorizando crédito ilimitado sin darse cuenta.
    creditLimit: z.number().min(LIMITS.MIN_CREDIT_LIMIT).max(LIMITS.MAX_CREDIT_LIMIT)
        .nullable().default(0),
    creditDays: z.number().int().min(LIMITS.MIN_CREDIT_DAYS).max(LIMITS.MAX_CREDIT_DAYS).default(0),
    // Sin `creditUsed`: la deuda no se declara al editar un cliente (BUG-030). Aceptarlo aquí era
    // además un agujero — el handler reemplaza el VO entero y el campo traía `.default(0)`, así que
    // un PUT legítimo que tocara las condiciones de crédito ponía la deuda a cero en silencio.
});

/** Dirección del cliente */
const customerAddressSchema = z.object({
    street: z.string().min(1).max(LIMITS.MAX_ADDRESS_LINE_LENGTH),
    street2: z.string().max(LIMITS.MAX_ADDRESS_LINE_LENGTH).nullable().default(null),
    city: z.string().min(1).max(LIMITS.MAX_ADDRESS_LINE_LENGTH),
    state: z.string().min(1).max(LIMITS.MAX_ADDRESS_LINE_LENGTH),
    postalCode: z.string().min(1).max(LIMITS.MAX_POSTAL_CODE_LENGTH),
    country: z.string().min(1).max(LIMITS.MAX_ADDRESS_LINE_LENGTH),
});

// ============================================================
// ENUMS
// ============================================================

const customerTypeEnum = z.enum(TYPES as unknown as [string, ...string[]]);
const customerStatusEnum = z.enum(STATUSES as unknown as [string, ...string[]]);

/** Datos fiscales del receptor para el CFDI 4.0 */
const customerFiscalProfileSchema = z.object({
    fiscalRegime: z.string().regex(/^[A-Za-z0-9]{2,5}$/, 'Clave de régimen fiscal del SAT inválida'),
    cfdiUse: z.string().regex(/^[A-Za-z0-9]{2,5}$/, 'Clave de uso del CFDI inválida').default('G03'),
    taxZipCode: z.string().regex(/^\d{5}$/, 'El código postal fiscal debe tener 5 dígitos'),
    /**
     * D8 · El cliente es contribuyente de IEPS por los bienes que compra y pide el impuesto por
     * separado en su factura (LIEPS art. 19, fr. II). Sin esto, el IEPS va dentro del precio.
     */
    desgloseIeps: z.boolean().optional(),
});

// ============================================================
// PARAMS
// ============================================================

/** Validación de parámetro :id en la URL */
export const customerIdParamSchema = z.object({
    id: z.string().uuid('El ID debe ser un UUID válido'),
});

// ============================================================
// COMMANDS
// ============================================================

/** POST /api/customers — Crear cliente */
export const createCustomerSchema = z.object({
    id: z.string().uuid(),
    name: z.string().min(LIMITS.MIN_NAME_LENGTH).max(LIMITS.MAX_NAME_LENGTH),
    /**
     * Opcional: sin código, la nube lo numera en su propia serie (`CLI-W00001`). El escritorio
     * numera `CLI-00001` sin red; la `W` marca lo que numeró la nube, así los dos nunca dan el mismo
     * código (ADR-018, serie por origen).
     */
    code: z.string().min(1).max(LIMITS.MAX_CODE_LENGTH).optional(),
    type: customerTypeEnum,
    email: z.string().email().max(LIMITS.MAX_EMAIL_LENGTH).nullable().optional(),
    phone: z.string().min(LIMITS.MIN_PHONE_LENGTH).max(LIMITS.MAX_PHONE_LENGTH).nullable().optional(),
    /** T3 de P-011: con la forma del SAT, o el alta no pasa (antes «ABC123» se guardaba). */
    taxId: rfcOpcionalSchema,
    fiscalProfile: customerFiscalProfileSchema.nullable().optional(),
    creditConfig: customerCreditConfigSchema.optional(),
    address: customerAddressSchema.nullable().optional(),
    notes: z.string().max(LIMITS.MAX_NOTES_LENGTH).nullable().optional(),
    /** V1 · lista de precios, grupo y condición de pago propios del cliente. */
    comercial: comercialDelClienteSchema.optional(),
});

/** PUT /api/customers/:id — Actualizar cliente */
export const updateCustomerSchema = z.object({
    version: z.number().int().min(1),
    name: z.string().min(LIMITS.MIN_NAME_LENGTH).max(LIMITS.MAX_NAME_LENGTH).optional(),
    email: z.string().email().max(LIMITS.MAX_EMAIL_LENGTH).nullable().optional(),
    phone: z.string().min(LIMITS.MIN_PHONE_LENGTH).max(LIMITS.MAX_PHONE_LENGTH).nullable().optional(),
    /** T3 de P-011: con la forma del SAT, o el alta no pasa (antes «ABC123» se guardaba). */
    taxId: rfcOpcionalSchema,
    fiscalProfile: customerFiscalProfileSchema.nullable().optional(),
    address: customerAddressSchema.nullable().optional(),
    creditConfig: customerCreditConfigSchema.optional(),
    notes: z.string().max(LIMITS.MAX_NOTES_LENGTH).nullable().optional(),
    /** V1 · lista de precios, grupo y condición de pago propios del cliente. */
    comercial: comercialDelClienteSchema.optional(),
});

/** DELETE /api/customers/:id (query params) */
export const deleteCustomerSchema = z.object({
    version: z.coerce.number().int().min(1),
});

/** POST /api/customers/:id/activate | deactivate — Version en body */
export const versionBodySchema = z.object({
    version: z.number().int().min(1),
});

/** POST /api/customers/:id/block — Version + reason en body */
export const blockCustomerSchema = z.object({
    version: z.number().int().min(1),
    reason: z.string().max(LIMITS.MAX_NOTES_LENGTH).optional(),
});

// Aquí estaban `chargeCreditSchema` y `applyCreditPaymentSchema`, de las dos rutas que movían a
// mano el contador de deuda del cliente. Se van con él (BUG-030): cobrar se hace registrando un
// cobro (`POST /api/customer-payments`) y deshacerlo, cancelándolo.

// ============================================================
// QUERIES
// ============================================================

/** GET /api/customers — Listar con filtros y paginación offset */
export const getCustomersSchema = z.object({
    search: z.string().max(100).optional(),
    status: customerStatusEnum.optional(),
    type: customerTypeEnum.optional(),
    // Sin `hasOutstandingDebt`: filtraba por el contador muerto, así que devolvía **cero clientes**
    // por más que se fiara (BUG-030). Ninguna pantalla lo ofrecía. Vuelve en la fase 2 sobre
    // cuentas por cobrar, que es donde la deuda se sabe.
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(LIMITS.MAX_PAGE_SIZE).optional(),
});

/** GET /api/customers/cursor — Listar con paginación cursor */
export const getCustomersCursorSchema = z.object({
    cursor: z.string().optional(),
    limit: z.coerce.number().int().min(1).max(LIMITS.MAX_PAGE_SIZE).optional(),
    search: z.string().max(100).optional(),
    status: customerStatusEnum.optional(),
    type: customerTypeEnum.optional(),
});

/** GET /api/customers/search-pos — Búsqueda rápida para POS */
export const searchForPosSchema = z.object({
    query: z.string().min(1).max(100),
    limit: z.coerce.number().int().min(1).max(50).optional(),
});

// ============================================================
// SYNC
// ============================================================

/** POST /api/customers/sync/push — deriva del canónico src/sync */
export const syncPushCustomerSchema = syncPushRequestSchema;

/** POST /api/customers/sync/pull — deriva del canónico src/sync */
export const syncPullCustomerSchema = syncPullRequestSchema;
