import { describe, expect, it } from 'vitest';
import {
    TASA_IVA_FRONTERA,
    ajustarImpuestoAlVender,
    empresaCausaIeps,
    vendeConIvaDeFrontera,
    type ContextoFiscalDeLaVenta,
} from '../../src/tax/impuestoAlVender';

const iva16 = { kind: 'IVA', rate: 0.16, satFactor: 'Tasa', ieps: null };
const conIepsJ = { ...iva16, ieps: { rate: 0.08, factor: 'Tasa' as const, categoria: 'J' } };
const ctx = (o: Partial<ContextoFiscalDeLaVenta> = {}): ContextoFiscalDeLaVenta => ({
    estimuloFrontera: false,
    regionFronteriza: null,
    iepsCategorias: [],
    ...o,
});

describe('IM-6 · IVA de la frontera', () => {
    it('la tasa sale del catálogo de la ley', () => {
        expect(TASA_IVA_FRONTERA).toBe(0.08);
    });

    it('empresa inscrita y sucursal en la región: 16 % se cobra al 8 %', () => {
        expect(ajustarImpuestoAlVender(iva16, ctx({ estimuloFrontera: true, regionFronteriza: 'NORTE' })).rate).toBe(0.08);
        expect(ajustarImpuestoAlVender(iva16, ctx({ estimuloFrontera: true, regionFronteriza: 'sur' })).rate).toBe(0.08);
    });

    it('falta cualquiera de los dos: no cambia', () => {
        expect(ajustarImpuestoAlVender(iva16, ctx({ estimuloFrontera: true }))).toBe(iva16);
        expect(ajustarImpuestoAlVender(iva16, ctx({ regionFronteriza: 'NORTE' }))).toBe(iva16);
        expect(vendeConIvaDeFrontera({ estimuloFrontera: true, regionFronteriza: 'OESTE' })).toBe(false);
    });

    it('solo toca el IVA 16: tasa 0, exento y el IEPS se quedan', () => {
        const frontera = ctx({ estimuloFrontera: true, regionFronteriza: 'NORTE' });
        const cero = { kind: 'ZERO', rate: 0, satFactor: 'Tasa', ieps: null };
        expect(ajustarImpuestoAlVender(cero, frontera)).toBe(cero);
        expect(ajustarImpuestoAlVender(conIepsJ, frontera).ieps).toEqual(conIepsJ.ieps);
    });

    it('un IVA 16 viejo sin factor capturado también baja al 8 %', () => {
        const sinFactor = { kind: 'IVA', rate: 0.16, satFactor: null, ieps: null };
        expect(ajustarImpuestoAlVender(sinFactor, ctx({ estimuloFrontera: true, regionFronteriza: 'NORTE' })).rate).toBe(0.08);
    });

    it('sin contexto (no se sabe dónde se vende): no cambia', () => {
        expect(ajustarImpuestoAlVender(iva16, null)).toBe(iva16);
    });
});

describe('IM-7 · IEPS de la empresa que vende', () => {
    it('la empresa causa la clase del producto: se desglosa', () => {
        expect(ajustarImpuestoAlVender(conIepsJ, ctx({ iepsCategorias: ['J', 'A'] })).ieps).toEqual(conIepsJ.ieps);
    });

    it('la empresa declaró otras clases: va dentro del precio (sin IEPS en el renglón)', () => {
        expect(ajustarImpuestoAlVender(conIepsJ, ctx({ iepsCategorias: ['A'] })).ieps).toBeNull();
    });

    it('sin clases declaradas, o IEPS sin clase: se cobra lo del catálogo, como antes', () => {
        expect(empresaCausaIeps([], 'J')).toBe(true);
        expect(empresaCausaIeps(['A'], null)).toBe(true);
        expect(ajustarImpuestoAlVender(conIepsJ, ctx())).toBe(conIepsJ);
    });

    it('frontera y clase ajena a la vez: los dos ajustes', () => {
        const r = ajustarImpuestoAlVender(conIepsJ, ctx({ estimuloFrontera: true, regionFronteriza: 'NORTE', iepsCategorias: ['A'] }));
        expect(r).toMatchObject({ rate: 0.08, ieps: null });
    });
});
