/**
 * @fileoverview Schemas Zod para validación de rutas PosSession
 * @module PosSessionSchemas
 * @version 1.0.0
 */

import { z } from 'zod';
import { POS_SESSION_CONSTANTS, esMotivoManual, type CashMovementType } from '../constants/index.js';

const { LIMITS, STATUSES, CASH_MOVEMENT_TYPES, CASH_MOVEMENT_REASONS, CURRENCIES } =
    POS_SESSION_CONSTANTS;

// ── Enums ────────────────────────────────────────────────
const posSessionStatusEnum = z.enum(STATUSES as unknown as [string, ...string[]]);
const cashMovementTypeEnum = z.enum(CASH_MOVEMENT_TYPES as unknown as [string, ...string[]]);
const cashMovementReasonEnum = z.enum(CASH_MOVEMENT_REASONS as unknown as [string, ...string[]]);
const currencyEnum = z.enum(CURRENCIES as unknown as [string, ...string[]]);

// ── Sub-schemas ──────────────────────────────────────────
const closingBalanceSchema = z.object({
    expectedAmount: z.number().min(0),
    actualAmount: z.number().min(0),
    difference: z.number(),
    currency: currencyEnum,
});

const sessionSummarySchema = z.object({
    totalSales: z.number().min(0),
    totalRefunds: z.number().min(0),
    totalCashIn: z.number().min(0),
    totalCashOut: z.number().min(0),
    netCash: z.number(),
    transactionCount: z.number().int().min(0),
    refundCount: z.number().int().min(0),
    averageTicket: z.number().min(0),
    currency: currencyEnum,
});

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

// ── Params ───────────────────────────────────────────────
export const posSessionIdParamSchema = z.object({
    id: z.string().uuid('El ID debe ser un UUID válido'),
});

// ── Commands ─────────────────────────────────────────────
export const openPosSessionSchema = z.object({
    id: z.string().uuid(),
    locationId: z.string().uuid(),
    openingBalanceAmount: z.number()
        .min(LIMITS.MIN_OPENING_BALANCE)
        .max(LIMITS.MAX_OPENING_BALANCE),
    currency: currencyEnum.optional(),
    /**
     * Caja registradora en la que se abre el turno, y su nombre en snapshot (renombrarla no toca
     * los turnos pasados). Opcional: hasta el 2026-09-20 la nube no lo modelaba y el escritorio
     * lo guardaba solo en local. El escritorio lo manda con el turno; la web lo elige al abrir.
     */
    registerId: z.string().max(36).nullable().optional(),
    registerName: z.string().max(100).nullable().optional(),
});

export const versionBodySchema = z.object({
    version: z.number().int().min(1),
});

export const closePosSessionSchema = z.object({
    version: z.number().int().min(1),
    closingBalance: closingBalanceSchema,
    summary: sessionSummarySchema,
    cashClosureId: z.string().uuid(),
});

export const addCashMovementSchema = z
    .object({
        version: z.number().int().min(1),
        type: cashMovementTypeEnum,
        reason: cashMovementReasonEnum,
        amount: z.number().positive(),
        description: z.string().max(LIMITS.MAX_MOVEMENT_DESCRIPTION).nullable().optional(),
        /** Concepto de gasto (F6.7). Solo en un gasto de caja; nulo = Otros gastos. */
        expenseConceptId: z.string().uuid().nullable().optional(),
        /** El área que consumió el gasto de caja (plan de Departamentos). Solo con motivo «Gasto». */
        departmentId: z.string().uuid().nullable().optional(),
        /**
         * E2 · La cuenta de efectivo del otro lado: la caja fuerte o la caja chica a la que va un
         * retiro, o de la que viene el cambio.
         */
        cashAccountId: z.string().uuid().nullable().optional(),
        /** E2 · O la persona que se lleva el retiro: va a su cuenta «en manos de». */
        custodianUserId: z.string().uuid().nullable().optional(),
    })
    .refine((m) => !m.expenseConceptId || (m.reason === 'EXPENSE' && m.type === 'CASH_OUT'), {
        message: 'El concepto de gasto solo va en una salida de caja con motivo «Gasto».',
        path: ['expenseConceptId'],
    })
    .refine((m) => !m.departmentId || (m.reason === 'EXPENSE' && m.type === 'CASH_OUT'), {
        message: 'El departamento solo va en una salida de caja con motivo «Gasto».',
        path: ['departmentId'],
    })
    // E0 · A mano solo lo que no tiene documento: el pago al proveedor se registra como pago, el
    // abono como abono. Y `DEPOSIT` ya no: decía dos cosas con asientos opuestos.
    .refine((m) => esMotivoManual(m.type as CashMovementType, m.reason), {
        message: 'Ese motivo no se captura a mano: lo registra su documento (venta, abono, pago o cobro).',
        path: ['reason'],
    })
    // E2 · Un retiro dice a dónde va: el efectivo no desaparece al salir del cajón.
    .refine((m) => m.reason !== 'WITHDRAWAL' || Boolean(m.cashAccountId) !== Boolean(m.custodianUserId), {
        message: 'Di a dónde va el retiro: la caja fuerte, una caja chica o las manos de alguien.',
        path: ['cashAccountId'],
    })
    .refine((m) => !m.custodianUserId || m.reason === 'WITHDRAWAL', {
        message: 'Solo un retiro se le entrega a una persona.',
        path: ['custodianUserId'],
    })
    .refine((m) => !m.cashAccountId || m.reason === 'WITHDRAWAL' || m.reason === 'CHANGE_FUND', {
        message: 'La cuenta de efectivo va en un retiro (a dónde) o en una entrada de cambio (de dónde).',
        path: ['cashAccountId'],
    });

export const updateNotesSchema = z.object({
    version: z.number().int().min(1),
    notes: z.string().max(LIMITS.MAX_NOTES).nullable(),
});

// ── Queries ──────────────────────────────────────────────
export const getPosSessionsSchema = z.object({
    status: posSessionStatusEnum.optional(),
    locationId: z.string().uuid().optional(),
    userId: z.string().uuid().optional(),
    dateFrom: z.coerce.date().optional(),
    dateTo: z.coerce.date().optional(),
    /** Buscador de la lista (2026-11-19). */
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const getActiveSessionSchema = z.object({
    locationId: z.string().uuid(),
});

export const getOpenByLocationSchema = z.object({
    locationId: z.string().uuid(),
});

export const getDailyStatsSchema = z.object({
    dateFrom: z.coerce.date(),
    dateTo: z.coerce.date(),
});

// ── Sync ─────────────────────────────────────────────────
export const syncPushPosSessionSchema = z.object({
    tenantId: z.string().uuid(),
    deviceId: z.string().min(1),
    changes: z.array(syncChangeSchema).min(1),
});

/** POST /api/pos-sessions/sync/pull */
export const syncPullPosSessionsSchema = z.object({
    tenantId: z.string().uuid(),
    lastSyncedAt: z.string().datetime().optional(),
    limit: z.number().int().min(1).max(1000).optional(),
    offset: z.number().int().min(0).optional(),
});
