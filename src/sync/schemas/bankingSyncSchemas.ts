/**
 * @fileoverview Payloads del sync de Bancos entre el escritorio y la nube (frente A · A1).
 * @module sync/schemas/bankingSync
 *
 * Cuatro entidades viajan: `bank-account`, `transaction-category`, `bank-transfer` y
 * `bank-transaction`. Son los **hechos**, no sus acumulados: ningún payload lleva saldo. El saldo de
 * una cuenta es `openingBalance` + Σ de sus movimientos no anulados, y cada punta lo deriva
 * (paridad de plataformas, §4). Que la nube diga `currentBalance` en sus respuestas HTTP no cambia
 * esto: por el sync nunca viaja.
 *
 * Son planos y en camelCase, con las mismas columnas que `bank_*` de la nube. Las fechas civiles
 * (`openingDate`, `date`) van como `AAAA-MM-DD`; los importes, como número.
 *
 * Solo se declara lo que el escritorio **sube**; lo que baja es el DTO del pull, que añade
 * `tenantId` y las marcas de auditoría.
 */

import { z } from 'zod';
import { BANKING_CONSTANTS } from '../../banking/constants/bankingConstants.js';
import { upsertReconciliationRuleSchema } from '../../banking/schemas/bankingSchemas.js';

const { LIMITS } = BANKING_CONSTANTS;

const fechaCivil = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha civil AAAA-MM-DD');
const importe = z.number().finite();
const texto = (max: number) => z.string().max(max);

/** `credit_card` de la cuenta: solo `CREDIT_CARD`. */
const tarjetaSchema = z
    .object({
        cutoffDay: z.number().int().min(1).max(31).nullish(),
        paymentDay: z.number().int().min(1).max(31).nullish(),
        creditLimit: z.number().nullish(),
    })
    .nullable();

/** Cuenta de tesorería. `TRANSIT` no se acepta del escritorio: la crea la nube en el primer traspaso. */
export const bankAccountSyncSchema = z.object({
    id: z.string().uuid(),
    name: z.string().min(LIMITS.MIN_NAME_LENGTH).max(LIMITS.MAX_NAME_LENGTH),
    kind: z.enum(['BANK', 'CASH', 'CREDIT_CARD', 'PSP', 'LOAN']),
    bankName: texto(LIMITS.MAX_BANK_NAME_LENGTH).nullish(),
    accountNumber: texto(LIMITS.MAX_ACCOUNT_NUMBER_LENGTH).nullish(),
    clabe: texto(LIMITS.CLABE_LENGTH).nullish(),
    currency: z.string().length(3),
    openingBalance: importe,
    openingDate: fechaCivil,
    locationId: z.string().uuid().nullish(),
    businessLineId: z.string().uuid().nullish(),
    ledgerAccountCode: texto(20).nullish(),
    creditCard: tarjetaSchema.nullish(),
    /**
     * E1 de historico/2026-11-efectivo (2.92.0). Opcionales: un escritorio viejo no los manda y la nube
     * conserva los que tenía. La caja fuerte y «en manos de» no cambian de rol desde fuera.
     */
    cashRole: z.enum(BANKING_CONSTANTS.CASH_ROLES).nullish(),
    responsibleUserId: z.string().uuid().nullish(),
    fixedFund: importe.nullish(),
    maxExpense: importe.nullish(),
    status: z.enum(BANKING_CONSTANTS.STATUSES),
    version: z.number().int().min(1),
});

/** Categoría del usuario. Las de sistema (`isSystem`) solo bajan: no se aceptan del escritorio. */
export const transactionCategorySyncSchema = z.object({
    id: z.string().uuid(),
    name: z.string().min(LIMITS.MIN_NAME_LENGTH).max(LIMITS.MAX_NAME_LENGTH),
    flow: z.enum(BANKING_CONSTANTS.CATEGORY_FLOWS),
    ledgerAccountCode: texto(20).nullish(),
    status: z.enum(BANKING_CONSTANTS.STATUSES),
    version: z.number().int().min(1),
});

/** Cabecera de un traspaso. Inmutable: sus dos piernas son movimientos con este `transferId`. */
export const bankTransferSyncSchema = z.object({
    id: z.string().uuid(),
    fromAccountId: z.string().uuid(),
    toAccountId: z.string().uuid(),
    amount: importe.positive().max(LIMITS.MAX_AMOUNT),
    currency: z.string().length(3),
    date: fechaCivil,
    notes: texto(LIMITS.MAX_NOTES_LENGTH).nullish(),
    /** E3 de historico/2026-11-efectivo. Ausente = `TRANSFER` (lo que suba un escritorio viejo). */
    kind: z.enum(['TRANSFER', 'COLLECTION', 'DEPOSIT', 'REPLENISHMENT']).nullish(),
    /** Tanda 4: la bolsa y la evidencia del traslado. */
    bagNumber: z.string().trim().max(40).nullish(),
    evidenceFileId: z.string().uuid().nullish(),
    evidenceFileName: z.string().trim().max(200).nullish(),
    version: z.number().int().min(1),
});

const contraparteSchema = z
    .object({
        type: z.enum(BANKING_CONSTANTS.COUNTERPARTY_TYPES),
        id: z.string().nullish(),
        name: texto(LIMITS.MAX_COUNTERPARTY_NAME_LENGTH),
    })
    .nullable();

/**
 * Movimiento del ledger (append-only). `amount` > 0 y el signo lo da `direction`.
 *
 * El escritorio nunca marca `CLEARED` ni `reconciliationId`: eso lo hace la conciliación en la
 * nube (A4). Lo que sí puede subir es un movimiento `PENDING` o, tras anular uno, `VOID`.
 */
export const bankTransactionSyncSchema = z.object({
    id: z.string().uuid(),
    accountId: z.string().uuid(),
    date: fechaCivil,
    direction: z.enum(BANKING_CONSTANTS.DIRECTIONS),
    amount: importe.positive().max(LIMITS.MAX_AMOUNT),
    currency: z.string().length(3),
    categoryId: z.string().uuid(),
    counterparty: contraparteSchema.nullish(),
    sourceType: z.enum(BANKING_CONSTANTS.SOURCE_TYPES),
    sourceId: z.string().uuid().nullish(),
    cfdiUuids: z.array(z.string()).max(LIMITS.MAX_CFDI_UUIDS).default([]),
    reference: texto(LIMITS.MAX_REFERENCE_LENGTH).nullish(),
    notes: texto(LIMITS.MAX_NOTES_LENGTH).nullish(),
    transferId: z.string().uuid().nullish(),
    /**
     * La conciliación que lo confirmó (A4.1). El escritorio solo sube `CLEARED` cuando cerró él el estado de
     * cuenta: la nube lo acepta si ese estado existe, está `RECONCILED` y alguna de sus líneas ligó este
     * movimiento. Sin esa prueba, un `CLEARED` de banco o de pasarela se rechaza.
     */
    reconciliationId: z.string().uuid().nullish(),
    /** Quien capturó. Si el operador del escritorio no tiene id de usuario de la nube, la nube pone el de la sesión. */
    userId: z.string().uuid().nullish(),
    status: z.enum(BANKING_CONSTANTS.TRANSACTION_STATUSES),
    version: z.number().int().min(1),
    /**
     * H4 · Los cobros de cliente que explica este depósito (B2): el reparto `CUST_PAYMENT` del movimiento. Baja
     * siempre (lista vacía si no trae ninguno) y el escritorio lo sube cuando vincula o crea un cobro desde el
     * depósito, con la versión del movimiento subida. **Ausente** al subir = «no lo toco» (un escritorio viejo, o
     * un cambio que no es del reparto); **lista vacía** = desvincular todo.
     *
     * Folio y cliente van como foto del momento, igual que en la nube: el cobro puede no haber subido todavía.
     */
    customerPayments: z
        .array(
            z.object({
                customerPaymentId: z.string().uuid(),
                appliedAmount: importe.positive(),
                folio: texto(50).nullish(),
                customerName: texto(200).nullish(),
            }),
        )
        .max(100)
        .optional(),
});

/**
 * Tanda 5 de historico/2026-11-efectivo: el arqueo de un lugar de efectivo como documento (`cash-count`). Inmutable: lo contado y lo
 * esperado en ese momento, con su desglose. La diferencia, si la hubo, es un `bank-transaction` aparte (su id viaja aquí).
 */
export const cashCountSyncSchema = z.object({
    id: z.string().uuid(),
    countNumber: z.string().trim().min(1).max(40),
    accountId: z.string().uuid(),
    date: fechaCivil,
    expected: importe,
    counted: importe.min(0),
    difference: importe,
    denominations: z.array(z.object({ value: z.number().positive(), quantity: z.number().int().min(0) })).max(40).nullish(),
    explanation: texto(400).nullish(),
    responsibleUserId: z.string().uuid().nullish(),
    responsibleName: texto(150).nullish(),
    transactionId: z.string().uuid().nullish(),
    version: z.number().int().min(1),
});

/**
 * Tanda G3 (2026-12-22): el pago programado (`scheduled-payment`, Bancos N4) viaja como las demás piezas de Bancos.
 *
 * Su estado no viaja: se deriva de dos **hechos** —`settledTransactionId` (pagada) y `cancelledAt` (cancelada)— y del
 * reloj (vencida). Un hecho, una vez puesto, ya no se quita: la nube lo conserva aunque llegue un cambio sin él. Así
 * dos puntas que pagan o cancelan sin red no se pisan con «gana el último» (§4 del mandato de paridad).
 *
 * El movimiento que liquida (`settledTransactionId`) sube antes como `bank-transaction`: la nube tiene la llave foránea.
 */
export const scheduledPaymentSyncSchema = z.object({
    id: z.string().uuid(),
    direction: z.enum(['IN', 'OUT']),
    categoryId: z.string().uuid(),
    bankAccountId: z.string().uuid().nullish(),
    amount: importe.positive().max(LIMITS.MAX_AMOUNT),
    currency: z.string().length(3),
    description: z.string().trim().min(1).max(BANKING_CONSTANTS.SCHEDULED_PAYMENT_LIMITS.MAX_DESCRIPTION_LENGTH),
    dueDate: fechaCivil,
    accrualDate: fechaCivil,
    sourceType: z.enum(BANKING_CONSTANTS.SCHEDULED_PAYMENT_SOURCE_TYPES),
    sourceId: z.string().uuid().nullish(),
    templateId: z.string().uuid().nullish(),
    settledTransactionId: z.string().uuid().nullish(),
    /** ISO 8601 con hora. */
    cancelledAt: z.string().datetime({ offset: true }).nullish(),
    cancelReason: texto(200).nullish(),
    version: z.number().int().min(1),
});

export type ScheduledPaymentSync = z.infer<typeof scheduledPaymentSyncSchema>;

/**
 * Tanda G4 (2026-12-22): la regla automática de la conciliación (`reconciliation-rule`). Las mismas validaciones que
 * la API (`upsertReconciliationRuleSchema`), con el id obligatorio, el estado y la versión. Desactivar es cambiar el
 * estado; el borrado de la nube baja como delete.
 */
export const reconciliationRuleSyncSchema = upsertReconciliationRuleSchema.omit({ id: true }).extend({
    id: z.string().uuid(),
    status: z.enum(['ACTIVE', 'INACTIVE']),
    version: z.number().int().min(1),
});

export type ReconciliationRuleSync = z.infer<typeof reconciliationRuleSyncSchema>;
export type CashCountSync = z.infer<typeof cashCountSyncSchema>;
export type BankAccountSync = z.infer<typeof bankAccountSyncSchema>;
export type TransactionCategorySync = z.infer<typeof transactionCategorySyncSchema>;
export type BankTransferSync = z.infer<typeof bankTransferSyncSchema>;
export type BankTransactionSync = z.infer<typeof bankTransactionSyncSchema>;

const lineaDeEstadoSchema = z.object({
    id: z.string().uuid(),
    date: fechaCivil,
    description: texto(LIMITS.MAX_NOTES_LENGTH).max(BANKING_CONSTANTS.RECONCILIATION_LIMITS.MAX_LINE_DESCRIPTION_LENGTH),
    reference: texto(LIMITS.MAX_REFERENCE_LENGTH).nullish(),
    /** Con signo: positivo abona (entra), negativo carga (sale). Nunca cero. */
    amount: importe.refine((v) => v !== 0, 'Un renglón de cero no es un movimiento'),
    sequence: z.number().int().min(0),
    matchStatus: z.enum(BANKING_CONSTANTS.MATCH_STATUSES),
    matchOrigin: z.enum(BANKING_CONSTANTS.MATCH_ORIGINS).nullish(),
    matchedTransactionIds: z.array(z.string().uuid()).max(BANKING_CONSTANTS.RECONCILIATION_LIMITS.MAX_MATCHED_TRANSACTIONS).default([]),
    suggestion: z.record(z.unknown()).nullish(),
});

/**
 * Estado de cuenta con sus líneas (A4.1). Las líneas viajan dentro del estado: no tienen versión propia, y la
 * unidad que se versiona y se concilia es el estado entero. `RECONCILIATION_ID` de los movimientos apunta a su `id`.
 *
 * Las dos puntas importan lo mismo: CSV, Excel, PDF y foto. El PDF y la foto los lee siempre la nube (cuestan un
 * modelo): el escritorio los manda a `POST /api/bank-statements/extract` y guarda la lectura revisada aquí, con la
 * llave del original en `sourceFileKey` (tanda G6). La llave es la de la nube: `bank-statements/{tenantId}/…`.
 */
export const bankStatementSyncSchema = z.object({
    id: z.string().uuid(),
    accountId: z.string().uuid(),
    periodStart: fechaCivil,
    periodEnd: fechaCivil,
    openingBalance: importe,
    closingBalance: importe,
    currency: z.string().length(3),
    source: z.enum(BANKING_CONSTANTS.STATEMENT_SOURCES),
    extractor: texto(100).nullish(),
    /** G6 · Llave del original en el almacén de la nube; null en CSV, Excel y captura manual. */
    sourceFileKey: texto(300).nullish(),
    status: z.enum(BANKING_CONSTANTS.STATEMENT_STATUSES),
    closedBy: z.string().max(36).nullish(),
    closedAt: z.coerce.date().nullish(),
    lines: z.array(lineaDeEstadoSchema).max(BANKING_CONSTANTS.RECONCILIATION_LIMITS.MAX_STATEMENT_LINES),
    version: z.number().int().min(1),
});

export type BankStatementSync = z.infer<typeof bankStatementSyncSchema>;
