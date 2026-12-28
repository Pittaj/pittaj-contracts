/**
 * @fileoverview Schemas Zod para validacion HTTP del modulo SalesOrder
 * @module infrastructure/api/schemas
 * @version 1.0.0
 */

import { z } from 'zod';
import { SALES_ORDER_CONSTANTS, SALES_ORDER_STATUSES } from '../constants/index.js';


const { LIMITS } = SALES_ORDER_CONSTANTS;

// ============================================================
// PARAMS
// ============================================================

/** Validacion de parametro :id en la URL. */
export const orderIdParamSchema = z.object({
  id: z.string().uuid('El ID debe ser un UUID valido'),
});

/** Parametros de linea :lineId. */
export const lineIdParamSchema = z.object({
  id: z.string().uuid('El ID debe ser un UUID valido'),
  lineId: z.string().uuid('El lineId debe ser un UUID valido'),
});

// ============================================================
// COMMANDS
// ============================================================

/** Esquema de direccion de entrega. */
const deliveryAddressSchema = z.object({
  street: z.string().min(1).max(200),
  exteriorNumber: z.string().max(20),
  interiorNumber: z.string().max(20).nullable().optional(),
  neighborhood: z.string().max(100).nullable().optional(),
  city: z.string().min(1).max(100),
  state: z.string().min(1).max(100),
  zipCode: z.string().min(1).max(20),
  country: z.string().min(1).max(100),
  reference: z.string().max(500).nullable().optional(),
  contactName: z.string().max(200).nullable().optional(),
  contactPhone: z.string().max(50).nullable().optional(),
});

/** POST /api/sales-orders — Crear orden de venta. */
export const createSalesOrderSchema = z.object({
  id: z.string().uuid(),
  /**
   * V2: el folio lo pone quien asigna la serie (ADR-018). La web lo omite y la nube lo toma de la
   * serie `QUOTE` u `ORDER` (o `COT-#####`/`PED-#####`); el escritorio lo manda ya foliado con la
   * serie de su caja.
   */
  orderNumber: z.string().min(1).max(50).optional(),
  /** V-1: nace como cotización (por omisión) o directo como pedido, sin cotizar. */
  comoCotizacion: z.boolean().optional(),
  /** Vigencia de la cotización, `AAAA-MM-DD`. Por omisión, 15 días. */
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  customerId: z.string().min(1).max(36),
  locationId: z.string().uuid(),
  assignedTo: z.string().uuid().nullable().optional(),
  deliveryAddress: deliveryAddressSchema.nullable().optional(),
  estimatedDeliveryDate: z.coerce.date().nullable().optional(),
  currency: z.string().length(3).optional(),
  notes: z.string().max(500).nullable().optional(),
  deviceId: z.string().optional(),
});

/** POST /api/sales-orders/:id/lines — Agregar linea. */
export const addLineSchema = z.object({
  productId: z.string().uuid(),
  productName: z.string().min(1).max(200),
  productCode: z.string().max(50).nullable().optional(),
  productSku: z.string().max(50).nullable().optional(),
  quantity: z.number().min(LIMITS.MIN_QUANTITY).max(LIMITS.MAX_QUANTITY),
  unitPrice: z.number().min(0).max(LIMITS.MAX_UNIT_PRICE),
  discountPercent: z.number().min(0).max(100).optional(),
  taxPercent: z.number().min(0).max(100).optional(),
  /**
   * `true` si el precio unitario ya trae el impuesto dentro (precio de etiqueta).
   *
   * Cambia la FÓRMULA, no un adorno: con `true` el impuesto se saca por residuo del total en vez
   * de sumarse sobre la base. Sin este campo la línea nacía siempre como IVA excluido y al editar
   * la cantidad se le subía el 16 % — ver `SalesOrderLine`.
   */
  taxIncluded: z.boolean().optional(),
  currency: z.string().length(3).optional(),
  notes: z.string().max(200).nullable().optional(),
  version: z.number().int().min(0),
});

/** PUT /api/sales-orders/:id/lines/:lineId — Actualizar linea. */
export const updateLineSchema = z.object({
  quantity: z.number().min(LIMITS.MIN_QUANTITY).max(LIMITS.MAX_QUANTITY).optional(),
  discountPercent: z.number().min(0).max(100).optional(),
  /**
   * Nuevo precio unitario (opcional). Lo manda quien cambió la cantidad y volvió a resolver el precio:
   * la lista del cliente tiene escalones por volumen, y 150 piezas no cuestan lo que una.
   */
  unitPrice: z.number().min(0).max(LIMITS.MAX_UNIT_PRICE).optional(),
  version: z.number().int().min(0),
});

/** DELETE /api/sales-orders/:id/lines/:lineId — Eliminar linea. */
export const removeLineSchema = z.object({
  version: z.coerce.number().int().min(0),
});

/** POST /api/sales-orders/:id/payments — Agregar pago. */
export const addPaymentSchema = z.object({
  paymentMethodId: z.string().uuid(),
  paymentMethodName: z.string().min(1).max(100),
  paymentMethodType: z.enum(['CASH', 'CARD', 'TRANSFER', 'CREDIT', 'OTHER']),
  amountPaid: z.number().min(0.01),
  currency: z.string().length(3).optional(),
  reference: z.string().max(200).nullable().optional(),
  dueDate: z.coerce.date().nullable().optional(),
  version: z.number().int().min(0),
});


/** POST /api/sales-orders/:id/confirm — Confirmar orden. */
export const confirmOrderSchema = z.object({
  version: z.number().int().min(0),
  /** El folio de pedido, si lo trae quien lo aceptó sin internet. La web lo omite. */
  orderNumber: z.string().min(1).max(50).optional(),
});



/** POST /api/sales-orders/:id/cancel — Cancelar orden. */
/** POST /api/sales-orders/:id/close — Cerrar: no se surte más; lo que faltaba se suelta. */
export const closeOrderSchema = z.object({
  reason: z.string().max(LIMITS.MAX_CLOSE_REASON_LENGTH).optional(),
  version: z.number().int().min(0),
});

/** PATCH /api/sales-orders/:id/validity — Cambiar la vigencia de la cotización. */
export const updateValiditySchema = z.object({
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  version: z.number().int().min(0),
});

export const cancelOrderSchema = z.object({
  reason: z.string().max(500).optional(),
  version: z.number().int().min(0),
});


// ============================================================
// QUERIES
// ============================================================

const salesOrderStatusEnum = z.enum(SALES_ORDER_STATUSES);
const salesOrderSortFieldEnum = z.enum([
  'createdAt', 'totalAmount', 'orderNumber', 'status', 'estimatedDeliveryDate', 'pendingOnOrder',
]);
const sortDirectionEnum = z.enum(['asc', 'desc']);

/** GET /api/sales-orders — Listar ordenes. */
export const getSalesOrdersSchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  status: salesOrderStatusEnum.optional(),
  customerId: z.string().max(36).optional(),
  assignedTo: z.string().uuid().optional(),
  locationId: z.string().uuid().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  orderNumber: z.string().max(50).optional(),
  minTotal: z.coerce.number().min(0).optional(),
  maxTotal: z.coerce.number().min(0).optional(),
  hasBalance: z.coerce.boolean().optional(),
  sortBy: salesOrderSortFieldEnum.optional(),
  sortOrder: sortDirectionEnum.optional(),
});

/** GET /api/sales-orders/customer/:customerId — Ordenes por cliente. */
export const customerIdParamSchema = z.object({
  customerId: z.string().min(1, 'El customerId es requerido'),
});

/** GET /api/sales-orders/assigned/:assignedTo — Ordenes por vendedor. */
export const assignedToParamSchema = z.object({
  assignedTo: z.string().uuid('El assignedTo debe ser un UUID valido'),
});

/** GET /api/sales-orders/pipeline — Resumen del pipeline. */
export const pipelineSummarySchema = z.object({
  locationId: z.string().uuid().optional(),
});
