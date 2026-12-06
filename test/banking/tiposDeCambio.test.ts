import { describe, it, expect } from 'vitest';
import {
    tipoDeCambioAl, aPesos, monedasEnUso, guardarTipoDeCambioSchema, redondearTipoDeCambio, nombreDeMoneda, diferenciaCambiaria,
} from '../../src/banking/tiposDeCambio.js';

const tipos = [
    { currency: 'USD', date: '2026-12-01', rate: 17.1 },
    { currency: 'USD', date: '2026-12-04', rate: 17.35 },
    { currency: 'EUR', date: '2026-12-03', rate: 19.9 },
];

describe('tipoDeCambioAl', () => {
    it('usa el del día o el último anterior (el sábado, el del viernes)', () => {
        expect(tipoDeCambioAl(tipos, 'USD', '2026-12-04')).toEqual({ rate: 17.35, date: '2026-12-04' });
        expect(tipoDeCambioAl(tipos, 'usd', '2026-12-05')).toEqual({ rate: 17.35, date: '2026-12-04' });
        expect(tipoDeCambioAl(tipos, 'USD', '2026-12-02')).toEqual({ rate: 17.1, date: '2026-12-01' });
    });
    it('no inventa: sin uno anterior, null', () => {
        expect(tipoDeCambioAl(tipos, 'USD', '2026-11-30')).toBeNull();
        expect(tipoDeCambioAl(tipos, 'CAD', '2026-12-05')).toBeNull();
    });
    it('el peso vale 1', () => {
        expect(tipoDeCambioAl([], 'MXN', '2026-12-05')).toEqual({ rate: 1, date: '2026-12-05' });
    });
});

describe('conversión y catálogo', () => {
    it('aPesos redondea a centavos', () => {
        expect(aPesos(1234.56, 17.3512)).toBe(21421.1);
        expect(aPesos(100, 17.355)).toBe(1735.5);
    });
    it('monedasEnUso sin repetir y en orden', () => {
        expect(monedasEnUso(tipos)).toEqual(['EUR', 'USD']);
    });
    it('el redondeo del tipo de cambio es a 6 decimales', () => {
        expect(redondearTipoDeCambio(17.12345678)).toBe(17.123457);
    });
    it('nombre de la moneda, o su código si no es común', () => {
        expect(nombreDeMoneda('USD')).toBe('Dólar estadounidense');
        expect(nombreDeMoneda('CHF')).toBe('CHF');
    });
});

describe('guardarTipoDeCambioSchema', () => {
    const base = { id: '0b5c3b5e-7a43-4d0e-9a59-0f0d7c2f4c11', date: '2026-12-05', rate: 17.35 };
    it('normaliza la moneda a mayúsculas', () => {
        expect(guardarTipoDeCambioSchema.parse({ ...base, currency: 'usd' }).currency).toBe('USD');
    });
    it('rechaza el peso, el cero y la moneda mal escrita', () => {
        expect(guardarTipoDeCambioSchema.safeParse({ ...base, currency: 'MXN' }).success).toBe(false);
        expect(guardarTipoDeCambioSchema.safeParse({ ...base, currency: 'USD', rate: 0 }).success).toBe(false);
        expect(guardarTipoDeCambioSchema.safeParse({ ...base, currency: 'DOLAR' }).success).toBe(false);
    });
});

describe('diferenciaCambiaria', () => {
    it('el dólar subió: lo que baja la deuda es lo de la compra y lo demás es pérdida', () => {
        // 116 USD comprados a 17.50 (2,030) y pagados a 18.10 (2,099.60).
        expect(diferenciaCambiaria({ importeEnDivisa: 116, tcDeLaCompra: 17.5, tcDelPago: 18.1 }))
            .toEqual({ aLaDeuda: 2030, pagadoEnPesos: 2099.6, diferencia: 69.6 });
    });
    it('el dólar bajó: utilidad, con signo menos', () => {
        expect(diferenciaCambiaria({ importeEnDivisa: 116, tcDeLaCompra: 17.5, tcDelPago: 17 }).diferencia).toBe(-58);
    });
    it('mismo tipo de cambio: sin diferencia', () => {
        expect(diferenciaCambiaria({ importeEnDivisa: 50, tcDeLaCompra: 17.5, tcDelPago: 17.5 }).diferencia).toBe(0);
    });
});
