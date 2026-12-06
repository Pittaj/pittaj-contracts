import { describe, expect, it } from 'vitest';
import { createDocumentSeriesSchema, TIPOS_DE_SERIE_DE_COMPRAS, TIPOS_DE_SERIE_INTERNOS } from '../../src/document-series/index.js';

/**
 * C7 · La compra y la orden de compra tienen su serie en Series y folios, pero solo para toda la web
 * (GLOBAL, la folia la nube) o por caja (BY_REGISTER, la folia esa computadora). Por sucursal la
 * tomarían la web y las cajas a la vez: ADR-018, una serie, un asignador.
 */
describe('series de compras', () => {
    const base = { id: '00000000-0000-4000-8000-000000000001', serie: 'OC', format: 'OC-{folio:00000}' };

    it('se pueden crear: son documentos internos', () => {
        for (const t of TIPOS_DE_SERIE_DE_COMPRAS) expect(TIPOS_DE_SERIE_INTERNOS).toContain(t);
    });

    it('para toda la web o por caja sí', () => {
        for (const docType of TIPOS_DE_SERIE_DE_COMPRAS) {
            expect(createDocumentSeriesSchema.safeParse({ ...base, docType, scope: 'GLOBAL' }).success).toBe(true);
            expect(createDocumentSeriesSchema.safeParse({ ...base, docType, scope: 'BY_REGISTER', scopeKey: 'caja-1', format: 'OC-{serie}-{folio:00000}' }).success).toBe(true);
        }
    });

    it('por sucursal no, y dice por qué', () => {
        const r = createDocumentSeriesSchema.safeParse({ ...base, docType: 'PURCHASE_ORDER', scope: 'BY_BRANCH', scopeKey: 'suc-1' });
        expect(r.success).toBe(false);
        expect(r.error?.issues[0]?.message).toMatch(/toda la web o una por caja/);
    });

    it('la de una caja lleva {serie} en el formato: dos cajas sin red no pueden dar el mismo folio', () => {
        const r = createDocumentSeriesSchema.safeParse({ ...base, docType: 'PURCHASE', scope: 'BY_REGISTER', scopeKey: 'caja-1', format: 'PED-{folio:0000}' });
        expect(r.success).toBe(false);
        expect(r.error?.issues[0]?.path).toEqual(['format']);
    });

    it('a los demás tipos no les cambia nada', () => {
        expect(createDocumentSeriesSchema.safeParse({ ...base, docType: 'TICKET', scope: 'BY_BRANCH', scopeKey: 'suc-1' }).success).toBe(true);
    });
});
