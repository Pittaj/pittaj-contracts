import { describe, expect, it } from 'vitest';
import {
    CLAVES_DE_COMPRAS,
    PURCHASE_SETTINGS_DEFAULT,
    compraSinOrdenPermitida,
    excesosAlRecibir,
    mensajeDeExceso,
} from '../../src/purchase/index.js';

const W = '33333333-3333-4333-8333-333333333333';

describe('configuración de Compras (tanda B)', () => {
    it('por omisión vale lo de antes: sin bodega fija, sin límite, sin exigir orden y $1 de tolerancia', () => {
        expect(PURCHASE_SETTINGS_DEFAULT).toEqual({ receiving: {}, orders: { requireForInventory: false }, cfdi: { roundingTolerance: 1 } });
    });

    it('la tolerancia del CFDI conserva su clave de siempre', () => {
        const claves = CLAVES_DE_COMPRAS.aClaves({ ...PURCHASE_SETTINGS_DEFAULT, cfdi: { roundingTolerance: 2.5 } });
        expect(claves['purchases.cfdi-tolerance']).toBe('2.5');
        expect(claves).not.toHaveProperty('purchases.cfdi.roundingTolerance');
        expect(CLAVES_DE_COMPRAS.deClaves({ 'purchases.cfdi-tolerance': '1.00' }).cfdi.roundingTolerance).toBe(1);
    });

    it('ida y vuelta', () => {
        const doc = { receiving: { defaultWarehouseId: W, overReceiptPercent: 10 }, orders: { requireForInventory: true }, cfdi: { roundingTolerance: 1 } };
        expect(CLAVES_DE_COMPRAS.deClaves(CLAVES_DE_COMPRAS.aClaves(doc))).toEqual(doc);
        expect(CLAVES_DE_COMPRAS.claves).toContain('purchases.receiving.overReceiptPercent');
    });

    it('exigir orden solo toca la mercancía sin orden', () => {
        const exige = { orders: { requireForInventory: true } };
        expect(compraSinOrdenPermitida(exige, { kind: 'INVENTORY' })).toBe(false);
        expect(compraSinOrdenPermitida(exige, { kind: 'INVENTORY', purchaseOrderId: W })).toBe(true);
        expect(compraSinOrdenPermitida(exige, { kind: 'EXPENSE' })).toBe(true);
        expect(compraSinOrdenPermitida({ orders: { requireForInventory: false } }, { kind: 'INVENTORY' })).toBe(true);
    });

    it('recibir de más: sin tolerancia no hay límite; con ella se cuenta lo comprado antes', () => {
        const renglones = [{ purchaseOrderLineId: 'a', nombre: 'Tornillo', pedido: 100, comprado: 60 }];
        expect(excesosAlRecibir(null, renglones, [{ purchaseOrderLineId: 'a', cantidadBase: 500 }])).toEqual([]);
        expect(excesosAlRecibir(10, renglones, [{ purchaseOrderLineId: 'a', cantidadBase: 50 }])).toEqual([]);
        const e = excesosAlRecibir(10, renglones, [{ purchaseOrderLineId: 'a', cantidadBase: 60 }]);
        expect(e).toEqual([{ purchaseOrderLineId: 'a', nombre: 'Tornillo', permitido: 110, quedaria: 120 }]);
        expect(mensajeDeExceso(e)).toContain('Tornillo: la orden admite 110 y quedarían 120');
        expect(excesosAlRecibir(0, renglones, [{ purchaseOrderLineId: 'a', cantidadBase: 40 }])).toEqual([]);
        expect(excesosAlRecibir(0, renglones, [{ purchaseOrderLineId: 'a', cantidadBase: 41 }])).toHaveLength(1);
    });
});
