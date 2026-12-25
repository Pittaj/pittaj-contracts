import { describe, expect, it } from 'vitest';
import { facturarRemisionesSchema, problemaParaFacturar } from '../../src/sales-order/index.js';

const R = (o: Partial<{ deliveryNumber: string; status: 'ACTIVE' | 'CANCELLED'; directSaleId: string | null; customerId: string; locationId: string }> = {}) => ({
    deliveryNumber: 'REM-00001', status: 'ACTIVE' as const, directSaleId: null, customerId: 'c1', locationId: 's1', ...o,
});

describe('V6 · facturar remisiones', () => {
    it('juntas: un cliente, una sucursal, vivas y sin facturar', () => {
        expect(problemaParaFacturar([R(), R({ deliveryNumber: 'REM-00002' })])).toBeNull();
        expect(problemaParaFacturar([])).toMatch(/al menos una/);
        expect(problemaParaFacturar([R({ status: 'CANCELLED' })])).toMatch(/REM-00001 está cancelada/);
        expect(problemaParaFacturar([R({ directSaleId: 'v1' })])).toMatch(/ya está facturada/);
        expect(problemaParaFacturar([R(), R({ customerId: 'c2' })])).toMatch(/un solo cliente/);
        expect(problemaParaFacturar([R(), R({ locationId: 's2' })])).toMatch(/una sola sucursal/);
    });

    it('el cuerpo pide al menos una remisión', () => {
        expect(facturarRemisionesSchema.safeParse({ deliveryIds: [] }).success).toBe(false);
        expect(facturarRemisionesSchema.safeParse({ deliveryIds: ['11111111-1111-4111-8111-111111111111'] }).success).toBe(true);
    });
});
