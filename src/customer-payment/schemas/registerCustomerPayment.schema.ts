/**
 * @fileoverview Zod schema para registrar un cobro de venta a crédito.
 * @module Contracts/CustomerPayment
 *
 * POST /api/customer-payments
 *
 * **Las aplicaciones son obligatorias y con al menos una.** Un cobro que solo dijera "el
 * cliente pagó $500" dejaría el saldo del cliente correcto y la antigüedad de saldos
 * inservible — y sin saber a qué venta pertenece, el REP de esa venta no se puede emitir.
 * Quien capture puede pedirle a la API que reparta el importe por antigüedad (`autoApply`),
 * pero el documento SIEMPRE termina con sus aplicaciones escritas.
 */

import { z } from 'zod';

/** Una parte del cobro aplicada a un documento concreto. */
export const customerPaymentApplicationSchema = z.object({
    /**
     * Documento que se abona: un ticket fiado o un pedido entregado y sin pagar.
     *
     * **No se pide el tipo**: el servidor sabe qué es cada id y lo resuelve. Pedirlo abriría la
     * puerta a que llegara mal —un ticket declarado como pedido— y el saldo se calcularía con la
     * fórmula equivocada.
     */
    documentId: z.string().uuid('El documento debe ser un UUID'),
    /** Cuánto de este cobro se aplica a ese documento (> 0, no puede exceder su saldo). */
    amount: z.number().positive('El importe aplicado debe ser mayor que 0'),
});

/** Body de POST /api/customer-payments. */
export const registerCustomerPaymentSchema = z.object({
    customerId: z.string().uuid('El cliente es obligatorio'),
    /** Importe total cobrado. Tiene que cuadrar con la suma de las aplicaciones. */
    amount: z.number().positive('El cobro debe ser mayor que 0'),
    /** Sucursal donde se cobró. Sin ella el cobro no se puede contabilizar. */
    locationId: z.string().max(36).optional(),
    paymentMethodId: z.string().max(36).optional(),
    paymentMethodName: z.string().max(100).optional(),
    /** Tipo de la forma de pago. `CREDIT` se rechaza: pagar una deuda con deuda no es un cobro. */
    paymentMethodType: z.string().max(20).optional(),
    sessionId: z.string().max(36).optional(),
    reference: z.string().max(100).optional(),
    notes: z.string().max(1000).optional(),
    /**
     * Cuenta de banco a la que entró el dinero (transferencia, tarjeta, cheque). Con ella el cobro
     * escribe su depósito en Bancos —categoría «Transferencia», puente 103-04, origen
     * `CUSTOMER_PAYMENT`— ya vinculado a este cobro, igual que el pago a proveedor escribe su salida.
     * La póliza del cobro carga la puente y el depósito, al conciliarse, la cierra contra el banco:
     * el peso entra una vez. Sin cuenta, el depósito llega con el estado de cuenta como antes.
     * No aplica al efectivo, que entra al cajón.
     */
    bankAccountId: z.string().uuid().optional(),
    /** Cuándo pagó el cliente (ISO 8601). Si no viene, ahora. */
    occurredAt: z.string().datetime().optional(),
    /**
     * A qué ventas se aplica.
     *
     * Si se omite, la API reparte el importe entre las ventas a crédito con saldo del
     * cliente, **de la más vieja a la más nueva** — que es como se cobra y como se calcula
     * la antigüedad. Si no alcanza a cubrirlas todas, la última queda parcial.
     */
    applications: z.array(customerPaymentApplicationSchema).min(1).optional(),
});

export type RegisterCustomerPaymentBody = z.infer<typeof registerCustomerPaymentSchema>;
export type CustomerPaymentApplicationInput = z.infer<typeof customerPaymentApplicationSchema>;
