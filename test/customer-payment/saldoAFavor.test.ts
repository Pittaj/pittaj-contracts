import { describe, expect, it } from 'vitest';
import { separarSaldos } from '../../src/customer-payment/saldoAFavor';

describe('separarSaldos (S1)', () => {
    it('la devolución de algo ya pagado queda a favor, no en cero', () => {
        expect(separarSaldos([-116])).toEqual({ debe: 0, aFavor: 116, neto: -116 });
    });
    it('el neto descuenta lo que tiene a favor de lo que debe', () => {
        expect(separarSaldos([500, -116, 0])).toEqual({ debe: 500, aFavor: 116, neto: 384 });
    });
    it('medio centavo es redondeo, no dinero', () => {
        expect(separarSaldos([0.004, -0.004])).toEqual({ debe: 0, aFavor: 0, neto: 0 });
    });
});
