import { describe, expect, it } from 'vitest';
import { desgloseDelPagoDePrestamo, registerLoanPaymentSchema } from '../../src/banking/index.js';

describe('desgloseDelPagoDePrestamo', () => {
  it('lo que no es capital son intereses con su IVA, al centavo', () => {
    const d = desgloseDelPagoDePrestamo(1_116, 1_000);
    expect(d).toEqual({ principalAmount: 1000, interestAmount: 100, interestTaxAmount: 16, totalAmount: 1116 });
  });

  it('el IVA absorbe el redondeo', () => {
    const d = desgloseDelPagoDePrestamo(1_234.57, 1_000);
    expect(Math.round((d.principalAmount + d.interestAmount + d.interestTaxAmount) * 100)).toBe(123457);
  });

  it('el capital no pasa del total', () => {
    expect(desgloseDelPagoDePrestamo(500, 900).principalAmount).toBe(500);
  });
});

describe('registerLoanPaymentSchema', () => {
  const base = {
    id: '11111111-1111-4111-8111-111111111111',
    loanAccountId: '22222222-2222-4222-8222-222222222222',
    fromAccountId: '33333333-3333-4333-8333-333333333333',
    date: '2026-12-20',
    principalAmount: 1000,
    interestAmount: 100,
    interestTaxAmount: 16,
  };
  it('acepta un pago normal', () => {
    expect(registerLoanPaymentSchema.safeParse(base).success).toBe(true);
  });
  it('rechaza un pago en ceros y pagar desde el mismo préstamo', () => {
    expect(registerLoanPaymentSchema.safeParse({ ...base, principalAmount: 0, interestAmount: 0, interestTaxAmount: 0 }).success).toBe(false);
    expect(registerLoanPaymentSchema.safeParse({ ...base, fromAccountId: base.loanAccountId }).success).toBe(false);
  });
});
