/**
 * @fileoverview S2 · Usar y reembolsar el saldo a favor del cliente.
 * @module Contracts/CustomerPayment/Schemas/SaldoAFavor
 *
 * El saldo a favor no es una cifra guardada: es lo pagado de más en sus documentos (saldo negativo).
 * Usarlo y reembolsarlo son cobros con aplicaciones negativas sobre esos documentos, así que el
 * saldo se corrige solo al leer (§4). De dónde sale lo decide el servidor: de lo más viejo a lo
 * más nuevo, como se cobra.
 */
import { z } from 'zod';
import { customerPaymentApplicationSchema } from './registerCustomerPayment.schema.js';

/** POST /api/customer-payments/compensations — pagar lo que se debe con lo que se le debe. */
export const usarSaldoAFavorSchema = z.object({
    customerId: z.string().uuid('El cliente es obligatorio'),
    /** Cuánto del saldo a favor se usa. No pasa de lo que tiene a favor ni de lo que debe. */
    amount: z.number().positive('El importe debe ser mayor que 0'),
    locationId: z.string().max(36).optional(),
    notes: z.string().max(1000).optional(),
    occurredAt: z.string().datetime().optional(),
    /** A qué se aplica. Si se omite, a lo que debe, de lo más viejo a lo más nuevo. */
    applications: z.array(customerPaymentApplicationSchema).min(1).optional(),
});
export type UsarSaldoAFavorBody = z.infer<typeof usarSaldoAFavorSchema>;

/** POST /api/customer-payments/refunds — regresarle el dinero al cliente. */
export const reembolsarSaldoAFavorSchema = z.object({
    customerId: z.string().uuid('El cliente es obligatorio'),
    /** Cuánto se le regresa, en positivo. No pasa de lo que tiene a favor. */
    amount: z.number().positive('El importe debe ser mayor que 0'),
    locationId: z.string().max(36).optional(),
    paymentMethodId: z.string().max(36).optional(),
    paymentMethodName: z.string().max(100).optional(),
    /** Efectivo sale del cajón (con `sessionId`); transferencia, del banco. Nunca crédito ni compensación. */
    paymentMethodType: z.string().max(20),
    sessionId: z.string().max(36).optional(),
    reference: z.string().max(100).optional(),
    notes: z.string().max(1000).optional(),
    occurredAt: z.string().datetime().optional(),
});
export type ReembolsarSaldoAFavorBody = z.infer<typeof reembolsarSaldoAFavorSchema>;
