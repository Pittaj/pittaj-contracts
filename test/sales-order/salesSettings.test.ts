import { describe, expect, it } from 'vitest';
import {
    CLAVES_DE_VENTAS,
    SALES_SETTINGS_DEFAULT,
    armarRemitidoSinFacturar,
    vigenciaPorOmision,
} from '../../src/sales-order/index.js';
import { condicionesDelCliente } from '../../src/customer/condicionesComerciales.js';

const TERM = '22222222-2222-4222-8222-222222222222';

describe('configuración de Ventas (tanda B)', () => {
    it('por omisión vale lo que estaba fijo en el código', () => {
        expect(SALES_SETTINGS_DEFAULT).toEqual({
            quotes: { validityDays: 15 },
            deliveries: { staleAfterDays: 30 },
            customers: {},
        });
    });

    it('viaja como claves sales.* y regresa igual', () => {
        const doc = { quotes: { validityDays: 7 }, deliveries: { staleAfterDays: 45 }, customers: { defaultPaymentTermId: TERM } };
        const claves = CLAVES_DE_VENTAS.aClaves(doc);
        expect(claves).toEqual({
            'sales.quotes.validityDays': '7',
            'sales.deliveries.staleAfterDays': '45',
            'sales.customers.defaultPaymentTermId': JSON.stringify(TERM),
        });
        expect(CLAVES_DE_VENTAS.deClaves(claves)).toEqual(doc);
    });

    it('lo vacío viaja como null, y una clave rota toma su valor por omisión sin tirar las demás', () => {
        expect(CLAVES_DE_VENTAS.aClaves(SALES_SETTINGS_DEFAULT)['sales.customers.defaultPaymentTermId']).toBe('null');
        const doc = CLAVES_DE_VENTAS.deClaves({ 'sales.quotes.validityDays': '"x"', 'sales.deliveries.staleAfterDays': '0', 'sales.customers.defaultPaymentTermId': '60' });
        expect(doc).toEqual(SALES_SETTINGS_DEFAULT);
        expect(CLAVES_DE_VENTAS.deClaves({ 'sales.quotes.validityDays': '{', 'sales.deliveries.staleAfterDays': '10' }).deliveries.staleAfterDays).toBe(10);
    });

    it('la vigencia por omisión toma los días configurados', () => {
        expect(vigenciaPorOmision(new Date('2026-12-26T18:00:00Z'), 7)).toBe('2027-01-02');
    });

    it('los días de remisión vieja cambian la cuenta del reporte', () => {
        const ahora = new Date('2026-12-26T12:00:00Z');
        const remisiones = [{ customerId: 'c', deliveredAt: '2026-12-06T12:00:00Z', totalAmount: 100, devuelto: 0 }];
        expect(armarRemitidoSinFacturar(remisiones, () => 'C', ahora).viejas).toBe(0);
        expect(armarRemitidoSinFacturar(remisiones, () => 'C', ahora, 15).viejas).toBe(1);
    });

    it('la condición general la toma el cliente sin condición propia ni de grupo', () => {
        const general = condicionesDelCliente({}, null, [{ id: TERM, dias: 30 }], TERM);
        expect(general).toMatchObject({ paymentTermId: TERM, origenCondicion: 'general', diasDeCredito: 30 });
        const sinGeneral = condicionesDelCliente({}, null, [{ id: TERM, dias: 30 }]);
        expect(sinGeneral).toMatchObject({ paymentTermId: null, origenCondicion: 'general', diasDeCredito: 0 });
    });
});
