import { describe, it, expect } from 'vitest';
import { guardarPriceListSchema } from '../../src/price-list/index.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const base = { baseVersion: null, name: 'Mayoreo', mode: 'EXPLICIT' as const };

describe('guardarPriceListSchema (tanda C)', () => {
    it('acepta una lista nueva por producto y pone los defaults', () => {
        const r = guardarPriceListSchema.parse({ ...base, items: [{ id: id(1), productId: id(2), price: 10, minQty: null, unit: null }] });
        expect(r).toMatchObject({ currency: 'MXN', isDefault: false, status: 'ACTIVE', formula: null, validFrom: null });
    });

    it('por fórmula exige fórmula, y descuento o margen menores a 100', () => {
        expect(guardarPriceListSchema.safeParse({ ...base, mode: 'FORMULA' }).success).toBe(false);
        expect(guardarPriceListSchema.safeParse({ ...base, mode: 'FORMULA', formula: { base: 'COST', operation: 'MARGIN', value: 100 } }).success).toBe(false);
        expect(guardarPriceListSchema.safeParse({ ...base, mode: 'FORMULA', formula: { base: 'COST', operation: 'MARKUP_PERCENT', value: 200 } }).success).toBe(true);
    });

    it('rechaza vigencia al revés, predeterminada inactiva y escalón repetido', () => {
        expect(guardarPriceListSchema.safeParse({ ...base, validFrom: '2027-02-01', validTo: '2027-01-01' }).success).toBe(false);
        expect(guardarPriceListSchema.safeParse({ ...base, isDefault: true, status: 'INACTIVE' }).success).toBe(false);
        const r = { productId: id(2), price: 9, minQty: 10, unit: null };
        expect(guardarPriceListSchema.safeParse({ ...base, items: [{ id: id(1), ...r }, { id: id(3), ...r }] }).success).toBe(false);
    });
});
