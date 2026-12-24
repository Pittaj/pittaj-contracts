import { describe, expect, it } from 'vitest';
import { cuadreDeComisiones, ventanaDeComisiones } from '../../src/banking/responses/BankFeeCfdiResponse.js';
import { RECEIVED_CFDI_LINK_KINDS } from '../../src/received-cfdi/schemas/receivedCfdi.schema.js';
import { linkCfdiToBankFeesSchema } from '../../src/banking/schemas/bankingSchemas.js';

describe('E5 · factura de comisiones de la pasarela', () => {
  it('la ventana va del mes anterior al de emisión hasta el fin del mes de emisión', () => {
    expect(ventanaDeComisiones('2026-11-03T10:00:00Z')).toEqual({ from: '2026-10-01', to: '2026-11-30' });
    expect(ventanaDeComisiones('2027-01-31')).toEqual({ from: '2026-12-01', to: '2027-01-31' });
    expect(ventanaDeComisiones('2028-03-01')).toEqual({ from: '2028-02-01', to: '2028-03-31' });
  });

  it('cuadra al centavo, y la diferencia es factura − movimientos', () => {
    const marcados = [
      { part: 'FEE' as const, amount: 20.98 },
      { part: 'TAX' as const, amount: 3.36 },
      { part: 'FEE' as const, amount: 10.01 },
      { part: 'TAX' as const, amount: 1.6 },
    ];
    expect(cuadreDeComisiones({ subtotal: 30.99, tax: 4.96 }, marcados)).toEqual({
      fee: 30.99, tax: 4.96, feeDifference: 0, taxDifference: 0, balanced: true,
    });
    const falta = cuadreDeComisiones({ subtotal: 40, tax: 6.4 }, marcados);
    expect([falta.feeDifference, falta.taxDifference, falta.balanced]).toEqual([9.01, 1.44, false]);
  });

  it('BANK_FEES cabe en la columna de 15 y registrar la diferencia pide la cuenta', () => {
    expect(RECEIVED_CFDI_LINK_KINDS).toContain('BANK_FEES');
    expect(Math.max(...RECEIVED_CFDI_LINK_KINDS.map((k) => k.length))).toBeLessThanOrEqual(15);
    const id = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
    expect(linkCfdiToBankFeesSchema.safeParse({ transactionIds: [id], difference: 'RECORD' }).success).toBe(false);
    expect(linkCfdiToBankFeesSchema.parse({ transactionIds: [id] }).difference).toBe('NONE');
  });
});
