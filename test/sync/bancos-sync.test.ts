import { describe, expect, it } from 'vitest';
import {
  bankAccountSyncSchema,
  bankStatementSyncSchema,
  scheduledPaymentSyncSchema,
  reconciliationRuleSyncSchema,
  bankTransactionSyncSchema,
  bankTransferSyncSchema,
  transactionCategorySyncSchema,
} from '../../src/sync/index.js';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const cuenta = {
  id: uuid(1), name: 'BBVA Empresa', kind: 'BANK', currency: 'MXN',
  openingBalance: 1000, openingDate: '2026-10-01', status: 'ACTIVE', version: 1,
};
const movimiento = {
  id: uuid(2), accountId: uuid(1), date: '2026-10-26', direction: 'OUT', amount: 250.5,
  currency: 'MXN', categoryId: uuid(3), sourceType: 'MANUAL', userId: uuid(4), status: 'PENDING', version: 1,
};

describe('A1 · payloads del sync de Bancos', () => {
  it('una cuenta válida pasa', () => {
    expect(bankAccountSyncSchema.safeParse(cuenta).success).toBe(true);
  });

  it('ningún payload lleva saldo: si alguien lo manda, se descarta', () => {
    const r = bankAccountSyncSchema.parse({ ...cuenta, currentBalance: 99999 });
    expect(r).not.toHaveProperty('currentBalance');
  });

  it('el escritorio no sube la cuenta puente', () => {
    expect(bankAccountSyncSchema.safeParse({ ...cuenta, kind: 'TRANSIT' }).success).toBe(false);
  });

  it('un movimiento válido pasa y un monto ≤ 0 no', () => {
    expect(bankTransactionSyncSchema.safeParse(movimiento).success).toBe(true);
    expect(bankTransactionSyncSchema.safeParse({ ...movimiento, amount: 0 }).success).toBe(false);
    expect(bankTransactionSyncSchema.safeParse({ ...movimiento, amount: -5 }).success).toBe(false);
  });

  it('la fecha del movimiento es civil, no un instante', () => {
    expect(bankTransactionSyncSchema.safeParse({ ...movimiento, date: '2026-10-26T10:00:00Z' }).success).toBe(false);
  });

  it('un traspaso lleva monto positivo y cuentas', () => {
    const t = { id: uuid(5), fromAccountId: uuid(1), toAccountId: uuid(6), amount: 100, currency: 'MXN', date: '2026-10-26', version: 1 };
    expect(bankTransferSyncSchema.safeParse(t).success).toBe(true);
    expect(bankTransferSyncSchema.safeParse({ ...t, amount: 0 }).success).toBe(false);
  });

  it('una categoría del usuario no declara isSystem', () => {
    const c = transactionCategorySyncSchema.parse({ id: uuid(7), name: 'Fletes', flow: 'OUT', status: 'ACTIVE', version: 1, isSystem: true });
    expect(c).not.toHaveProperty('isSystem');
  });
});

describe('A4.1 · payload del estado de cuenta', () => {
  const linea = (extra: Record<string, unknown> = {}) => ({
    id: uuid(80), date: '2026-10-20', description: 'DEPOSITO', amount: 1500.5, sequence: 0, matchStatus: 'UNMATCHED', ...extra,
  });
  const estado = (extra: Record<string, unknown> = {}) => ({
    id: uuid(70), accountId: uuid(1), periodStart: '2026-10-01', periodEnd: '2026-10-31', openingBalance: 1000, closingBalance: 2500.5,
    currency: 'MXN', source: 'CSV', status: 'IMPORTED', lines: [linea()], version: 1, ...extra,
  });

  it('un estado válido con sus líneas pasa', () => {
    expect(bankStatementSyncSchema.safeParse(estado()).success).toBe(true);
  });

  it('una línea de cero no es un movimiento', () => {
    expect(bankStatementSyncSchema.safeParse(estado({ lines: [linea({ amount: 0 })] })).success).toBe(false);
  });

  it('el estado de las líneas y el origen del archivo son cerrados', () => {
    expect(bankStatementSyncSchema.safeParse(estado({ lines: [linea({ matchStatus: 'RARO' })] })).success).toBe(false);
    expect(bankStatementSyncSchema.safeParse(estado({ source: 'FAX' })).success).toBe(false);
  });

  it('el movimiento puede traer la conciliación que lo confirmó', () => {
    const m = bankTransactionSyncSchema.parse({ ...movimiento, status: 'CLEARED', reconciliationId: uuid(70) });
    expect(m.reconciliationId).toBe(uuid(70));
  });
});

describe('G3 · payload del pago programado', () => {
  const pago = (extra: Record<string, unknown> = {}) => ({
    id: uuid(90), direction: 'OUT', categoryId: uuid(2), bankAccountId: null, amount: 8500, currency: 'MXN',
    description: 'Renta del local', dueDate: '2027-01-05', accrualDate: '2026-12-31', sourceType: 'MANUAL', version: 1, ...extra,
  });

  it('un pago pendiente pasa, sin cuenta todavía', () => {
    expect(scheduledPaymentSyncSchema.safeParse(pago()).success).toBe(true);
  });

  it('pagado y cancelado viajan como hechos, no como estado', () => {
    expect(scheduledPaymentSyncSchema.safeParse(pago({ settledTransactionId: uuid(91) })).success).toBe(true);
    expect(scheduledPaymentSyncSchema.safeParse(pago({ cancelledAt: '2026-12-22T18:00:00.000Z', cancelReason: 'Ya no aplica' })).success).toBe(true);
    expect(scheduledPaymentSyncSchema.safeParse(pago({ status: 'SETTLED' })).success).toBe(true); // campo ajeno: se ignora
    expect(scheduledPaymentSyncSchema.parse(pago({ status: 'SETTLED' }))).not.toHaveProperty('status');
  });

  it('el importe es positivo y la dirección y el origen son cerrados', () => {
    expect(scheduledPaymentSyncSchema.safeParse(pago({ amount: 0 })).success).toBe(false);
    expect(scheduledPaymentSyncSchema.safeParse(pago({ direction: 'X' })).success).toBe(false);
    expect(scheduledPaymentSyncSchema.safeParse(pago({ sourceType: 'OTRO' })).success).toBe(false);
  });
});

describe('G4 · payload de la regla automática', () => {
  const regla = (extra: Record<string, unknown> = {}) => ({
    id: uuid(95), name: 'Comisiones del banco', accountId: null, priority: 100, status: 'ACTIVE', version: 1,
    match: { descriptionContains: 'COMISION', sign: 'OUT' }, action: { type: 'SET_CATEGORY', categoryId: uuid(2) }, ...extra,
  });

  it('una regla de categoría válida pasa', () => {
    expect(reconciliationRuleSyncSchema.safeParse(regla()).success).toBe(true);
  });

  it('las validaciones de la API valen igual: sin categoría o con rango al revés no pasa', () => {
    expect(reconciliationRuleSyncSchema.safeParse(regla({ action: { type: 'SET_CATEGORY' } })).success).toBe(false);
    expect(reconciliationRuleSyncSchema.safeParse(regla({ match: { descriptionContains: 'X1', amountMin: 10, amountMax: 5 } })).success).toBe(false);
    expect(reconciliationRuleSyncSchema.safeParse(regla({ id: undefined })).success).toBe(false);
  });
});
