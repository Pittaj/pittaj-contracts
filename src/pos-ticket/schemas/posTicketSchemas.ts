/**
 * @fileoverview Schemas Zod para validacion HTTP del modulo PosTicket
 * @module infrastructure/api/schemas
 * @version 1.0.0
 */

import { z } from 'zod';
import { POS_TICKET_CONSTANTS } from '../constants/index.js';


const { LIMITS } = POS_TICKET_CONSTANTS;

// ============================================================
// PARAMS
// ============================================================

/** Validacion de parametro :id en la URL. */
export const ticketIdParamSchema = z.object({
  id: z.string().uuid('El ID debe ser un UUID valido'),
});

// ============================================================
// COMMANDS
// ============================================================

/** POST /api/pos-tickets — Crear ticket. */
export const createPosTicketSchema = z.object({
  id: z.string().uuid(),
  ticketNumber: z.string().min(1).max(50),
  posSessionId: z.string().uuid(),
  locationId: z.string().uuid(),
  customerId: z.string().uuid().nullable().optional(),
  currency: z.string().length(3).optional(),
  notes: z.string().max(500).nullable().optional(),
  deviceId: z.string().optional(),
});

/** POST /api/pos-tickets/:id/lines — Agregar linea. */
export const addLineSchema = z.object({
  productId: z.string().uuid(),
  productName: z.string().min(1).max(200),
  productSku: z.string().max(50).nullable().optional(),
  /** Código interno del producto (PRD-####); si falta se cae al SKU o a un derivado del id. */
  productCode: z.string().max(50).nullable().optional(),
  quantity: z.number().min(LIMITS.MIN_QUANTITY).max(LIMITS.MAX_QUANTITY),
  unitPrice: z.number().min(0).max(LIMITS.MAX_UNIT_PRICE),
  discountPercent: z.number().min(0).max(100).optional(),
  taxRate: z.number().min(0).max(1).optional(),
  /** El precio de etiqueta YA trae el impuesto (Tax.isIncluded): base/IVA por residuo. */
  taxIncluded: z.boolean().optional(),
  /** Nombre de la unidad de venta seleccionada (multi-UoM); null/omitido = unidad base. */
  unitName: z.string().max(50).nullable().optional(),
  /** Factor de la unidad a la unidad base (>0, default 1). qty_base = quantity * unitFactor. */
  unitFactor: z.number().positive().max(LIMITS.MAX_QUANTITY).optional(),
  notes: z.string().max(200).nullable().optional(),
  /**
   * Punto 33 de P-011 · La lista que explica el precio (`listaQueExplicaElPrecio`). Al editar: si
   * cambia el precio y no viene, la nube la borra (un precio manual no sale de ninguna lista).
   */
  priceListId: z.string().max(36).nullable().optional(),
  priceListName: z.string().max(100).nullable().optional(),
  version: z.number().int().min(0),
});

/** PUT /api/pos-tickets/:id/lines/:lineId — Editar línea (cantidad/precio/descuento/nota/unidad). */
export const updateLineQuantitySchema = z.object({
  quantity: z.number().min(LIMITS.MIN_QUANTITY).max(LIMITS.MAX_QUANTITY).optional(),
  /** Precio manual (permiso del operador; la UI muestra el candado). */
  unitPrice: z.number().min(0).max(LIMITS.MAX_UNIT_PRICE).optional(),
  discountPercent: z.number().min(0).max(100).optional(),
  notes: z.string().max(200).nullable().optional(),
  /** Cambio de unidad de venta (multi-UoM); el precio re-resuelto viaja en unitPrice. */
  unitName: z.string().max(50).nullable().optional(),
  unitFactor: z.number().positive().max(LIMITS.MAX_QUANTITY).optional(),
  /**
   * Punto 33 de P-011 · La lista que explica el precio (`listaQueExplicaElPrecio`). Al editar: si
   * cambia el precio y no viene, la nube la borra (un precio manual no sale de ninguna lista).
   */
  priceListId: z.string().max(36).nullable().optional(),
  priceListName: z.string().max(100).nullable().optional(),
  version: z.number().int().min(0),
});

/** DELETE /api/pos-tickets/:id/lines/:lineId — Eliminar linea. */
export const removeLineSchema = z.object({
  version: z.coerce.number().int().min(0),
});

/** POST /api/pos-tickets/:id/payments — Agregar pago. */
export const addPaymentSchema = z.object({
  paymentMethodId: z.string().uuid(),
  paymentMethodName: z.string().min(1).max(100),
  /** `CREDIT_NOTE` (C4): el pago con una nota de crédito; `paymentMethodId` es el id de la nota. La póliza del corte lo lleva a 206-02. */
  paymentMethodType: z.enum(['CASH', 'CARD', 'TRANSFER', 'CREDIT', 'OTHER', 'CREDIT_NOTE']),
  amountPaid: z.number().min(0.01),
  currency: z.string().length(3).optional(),
  reference: z.string().max(200).nullable().optional(),
  /**
   * Quién autorizó fiar POR ENCIMA de la línea de crédito del cliente (BUG-030).
   *
   * Solo tiene sentido con `paymentMethodType: 'CREDIT'`; en cualquier otro el mandato lo rechaza.
   * No se valida aquí como regla cruzada a propósito: quien decide es el guardia del handler, que
   * es el único que conoce el saldo. El schema solo acepta el dato.
   */
  authorizedBy: z.string().max(50).nullable().optional(),
  version: z.number().int().min(0),
});

/** POST /api/pos-tickets/:id/customer — Asignar/cambiar cliente del ticket (null = cliente de mostrador). */
export const assignCustomerSchema = z.object({
  customerId: z.string().uuid().nullable(),
  version: z.number().int().min(0),
});

/**
 * C2 de plan-caja-sin-salir · PUT /api/pos-tickets/:id/notes — La nota del ticket («pasa por él a las
 * 6»). Solo en un ticket abierto; vacía o null la borra.
 */
export const updateTicketNotesSchema = z.object({
  notes: z.string().max(500).nullable(),
  version: z.number().int().min(0),
});

/** POST /api/pos-tickets/:id/complete — Completar ticket. */
export const completePosTicketSchema = z.object({
  version: z.number().int().min(0),
  /**
   * I8c-2 · Las series de lo que se lleva, por renglón (`lineId` → series), para los productos que
   * se rastrean por serie. Tienen que estar en existencia en la bodega de la venta. Menos series que
   * piezas = el resto sale sin serie capturada.
   */
  serialNumbers: z.record(z.string(), z.array(z.string().trim().min(1).max(80)).max(500)).optional(),
  /**
   * (2.84.0) Combos con alternativas: por renglón (`lineId`), qué componente se llevó de cada grupo
   * de sustitución (`substituteGroup` → `productId`). Sin elegir = el primero del grupo.
   */
  componentChoices: z.record(z.string(), z.record(z.string(), z.string().min(1))).optional(),
});

/** POST /api/pos-tickets/:id/cancel — Cancelar ticket. */
export const cancelPosTicketSchema = z.object({
  reason: z.string().min(1).max(500),
  version: z.number().int().min(0),
});

/** POST /api/pos-tickets/:id/void — Anular ticket. */
export const voidPosTicketSchema = z.object({
  reason: z.string().min(1).max(500),
  version: z.number().int().min(0),
});

// ============================================================
// QUERIES
// ============================================================

const posTicketStatusEnum = z.enum(['OPEN', 'COMPLETED', 'VOIDED', 'CANCELLED']);
const posTicketSortFieldEnum = z.enum(['createdAt', 'totalAmount', 'ticketNumber', 'status']);
const sortDirectionEnum = z.enum(['asc', 'desc']);

/** GET /api/pos-tickets — Listar tickets. */
export const getPosTicketsSchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  status: posTicketStatusEnum.optional(),
  posSessionId: z.string().uuid().optional(),
  locationId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  ticketNumber: z.string().max(50).optional(),
  minTotal: z.coerce.number().min(0).optional(),
  maxTotal: z.coerce.number().min(0).optional(),
  sortBy: posTicketSortFieldEnum.optional(),
  sortOrder: sortDirectionEnum.optional(),
});

/** GET /api/pos-tickets/session/:sessionId — Tickets por sesion. */
export const sessionIdParamSchema = z.object({
  sessionId: z.string().uuid('El sessionId debe ser un UUID valido'),
});

/** GET /api/pos-tickets/daily-summary — Resumen diario. */
export const dailySummarySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha YYYY-MM-DD'),
  locationId: z.string().uuid().optional(),
});

/** Parametros de linea :lineId. */
export const lineIdParamSchema = z.object({
  id: z.string().uuid('El ID debe ser un UUID valido'),
  lineId: z.string().uuid('El lineId debe ser un UUID valido'),
});

// ============================================================
// SYNC
// ============================================================

/** Schema de un cambio individual de sincronización (Desktop → Cloud). */
const syncChangeSchema = z.object({
  id: z.string().uuid(),
  entityType: z.string().min(1),
  operation: z.enum(['create', 'update', 'delete', 'upsert']),
  data: z.record(z.unknown()).optional(),
  version: z.number().int(),
  localTimestamp: z.coerce.date(),
  deviceId: z.string().optional(),
  tenantId: z.string().uuid(),
});

/** POST /api/pos-tickets/sync/push — Sincroniza cambios locales hacia el servidor. */
export const syncPushPosTicketSchema = z.object({
  tenantId: z.string().uuid(),
  deviceId: z.string().min(1),
  changes: z.array(syncChangeSchema).min(1),
});

/** POST /api/pos-tickets/sync/pull — Obtiene cambios desde el servidor. */
export const syncPullPosTicketSchema = z.object({
  tenantId: z.string().uuid(),
  lastSyncedAt: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(1000).optional(),
  offset: z.number().int().min(0).optional(),
});
