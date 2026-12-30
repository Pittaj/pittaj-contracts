import { describe, it, expect } from 'vitest';
import { claveVigente, CLAVES_DE_MODULO } from '../../src/suite/catalogo.js';

describe('T2 de P-011 · claves que cambiaron', () => {
    it('compras/ordenes ahora es compras/compras; las demás se quedan', () => {
        expect(claveVigente('compras/ordenes')).toBe('compras/compras');
        expect(claveVigente('produccion/ordenes')).toBe('produccion/ordenes');
        expect(CLAVES_DE_MODULO).toContain('compras/compras');
        expect(CLAVES_DE_MODULO).not.toContain('compras/ordenes');
    });
});
