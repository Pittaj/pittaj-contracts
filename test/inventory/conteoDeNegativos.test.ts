/**
 * F2.4 · Qué entra en el conteo que reconcilia los negativos. Mismos casos en
 * `ConteoDeNegativosTests.cs` (escritorio).
 */
import { describe, expect, it } from 'vitest';
import { conteoDeNegativos, textoDeContarNegativos, type RenglonDeExistencia } from '../../src/inventory/conteoDeNegativos.js';

const r = (productId: string, warehouseId: string, onHand: number): RenglonDeExistencia => ({
    productId, productName: `P ${productId}`, productCode: null, warehouseId, onHand,
});

describe('conteoDeNegativos', () => {
    it('sin negativos no hay nada que contar', () => {
        expect(conteoDeNegativos([r('a', 'B1', 0), r('b', 'B1', 5)])).toEqual({ tipo: 'nada' });
    });

    it('todos en una bodega: se cuentan ahí, el más negativo primero', () => {
        const c = conteoDeNegativos([r('a', 'B1', -1), r('b', 'B1', 4), r('c', 'B1', -6)]);
        expect(c.tipo).toBe('contar');
        if (c.tipo !== 'contar') return;
        expect(c.bodegaId).toBe('B1');
        expect(c.productos.map((p) => p.productId)).toEqual(['c', 'a']);
    });

    it('en varias bodegas sin elegir: se pide elegir, no se adivina', () => {
        expect(conteoDeNegativos([r('a', 'B1', -1), r('b', 'B2', -2)])).toEqual({ tipo: 'elegir-bodega', bodegas: 2 });
    });

    it('con una bodega elegida, solo los de esa bodega', () => {
        const c = conteoDeNegativos([r('a', 'B1', -1), r('b', 'B2', -2)], 'B2');
        expect(c).toMatchObject({ tipo: 'contar', bodegaId: 'B2' });
    });

    it('el texto del botón', () => {
        expect(textoDeContarNegativos(1)).toBe('Contar este producto');
        expect(textoDeContarNegativos(3)).toBe('Contar estos 3');
    });
});
