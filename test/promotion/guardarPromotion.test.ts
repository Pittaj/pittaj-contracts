import { describe, it, expect } from 'vitest';
import { guardarPromotionSchema, limpiarParametrosDePromocion } from '../../src/promotion/index.js';

const destino = '00000000-0000-4000-8000-000000000001';
const base = { baseVersion: null, name: '2x1 en refrescos', scope: 'PRODUCT' as const, scopeTargetId: destino };

describe('guardarPromotionSchema (tanda C) · mismas reglas que el escritorio', () => {
    it('acepta cada tipo con su parámetro', () => {
        expect(guardarPromotionSchema.safeParse({ ...base, type: 'PERCENT', percent: 10 }).success).toBe(true);
        expect(guardarPromotionSchema.safeParse({ ...base, type: 'AMOUNT', amount: 5 }).success).toBe(true);
        expect(guardarPromotionSchema.safeParse({ ...base, type: 'NXM', buyQuantity: 2, payQuantity: 1 }).success).toBe(true);
        expect(guardarPromotionSchema.safeParse({ ...base, type: 'SPECIAL_PRICE', specialPrice: 0 }).success).toBe(true);
    });

    it('rechaza parámetros fuera de rango y destino faltante', () => {
        expect(guardarPromotionSchema.safeParse({ ...base, type: 'PERCENT', percent: 0 }).success).toBe(false);
        expect(guardarPromotionSchema.safeParse({ ...base, type: 'NXM', buyQuantity: 1, payQuantity: 1 }).success).toBe(false);
        expect(guardarPromotionSchema.safeParse({ ...base, scopeTargetId: null, type: 'AMOUNT', amount: 1 }).success).toBe(false);
    });

    it('al ticket solo porcentaje o monto, y las fechas en orden', () => {
        expect(guardarPromotionSchema.safeParse({ ...base, scope: 'TICKET', scopeTargetId: null, type: 'NXM', buyQuantity: 2, payQuantity: 1 }).success).toBe(false);
        expect(guardarPromotionSchema.safeParse({ ...base, type: 'AMOUNT', amount: 1, startDate: '2027-02-01', endDate: '2027-01-01' }).success).toBe(false);
    });

    it('limpiar deja solo el parámetro del tipo', () => {
        const r = limpiarParametrosDePromocion({ type: 'AMOUNT', scope: 'TICKET', scopeTargetId: destino, percent: 5, amount: 3, buyQuantity: 2, payQuantity: 1, specialPrice: 1, startDate: null, endDate: null });
        expect(r).toMatchObject({ scopeTargetId: null, percent: null, amount: 3, buyQuantity: null, specialPrice: null });
    });
});
