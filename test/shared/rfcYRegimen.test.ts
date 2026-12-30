import { describe, it, expect } from 'vitest';
import {
    esRfcBienFormado,
    tipoDePersonaDelRfc,
    regimenesParaElRfc,
    problemaDelRfcYRegimen,
    rfcOpcionalSchema,
} from '../../src/shared/rfcYRegimen.js';
import { createCustomerSchema } from '../../src/customer/schemas/customerSchemas.js';
import { createSupplierSchema } from '../../src/supplier/schemas/supplierSchemas.js';

describe('T3 de P-011 · RFC y régimen de un tercero', () => {
    it('🔴 un RFC sin la forma del SAT no pasa (QA: «ABC123» se guardaba)', () => {
        expect(esRfcBienFormado('ABC123')).toBe(false);
        expect(rfcOpcionalSchema.safeParse('ABC123').success).toBe(false);
        expect(rfcOpcionalSchema.safeParse('ABC010203XY9').success).toBe(true);
        expect(rfcOpcionalSchema.safeParse('').success).toBe(true);
        expect(rfcOpcionalSchema.safeParse(null).success).toBe(true);
    });

    it('el largo dice qué persona es; minúsculas y espacios no cuentan', () => {
        expect(tipoDePersonaDelRfc('ABC010203XY9')).toBe('MORAL');
        expect(tipoDePersonaDelRfc('pelj 800101 ab1')).toBe('FISICA');
        expect(tipoDePersonaDelRfc('XAXX010101000')).toBe('FISICA');
        expect(tipoDePersonaDelRfc('nada')).toBeNull();
    });

    it('🔴 a una empresa no se le ofrece «Sueldos y salarios»', () => {
        const claves = regimenesParaElRfc('ABC010203XY9').map((r) => r.clave);
        expect(claves).toContain('601');
        expect(claves).toContain('626');
        expect(claves).not.toContain('605');
        expect(claves).not.toContain('612');
        const deUnaPersona = regimenesParaElRfc('PELJ800101AB1').map((r) => r.clave);
        expect(deUnaPersona).toContain('612');
        expect(deUnaPersona).not.toContain('601');
    });

    it('nombra el choque entre RFC y régimen', () => {
        expect(problemaDelRfcYRegimen('ABC010203XY9', '605')).toMatch(/personas físicas/);
        expect(problemaDelRfcYRegimen('PELJ800101AB1', '601')).toMatch(/empresas/);
        expect(problemaDelRfcYRegimen('ABC010203XY9', '601')).toBeNull();
        expect(problemaDelRfcYRegimen('', '605')).toBeNull();
        expect(problemaDelRfcYRegimen('ABC010203XY9', '999')).toBeNull();
    });

    it('un NIT de otro país pasa sin régimen, como en la nube; con régimen del SAT, no', () => {
        expect(rfcOpcionalSchema.safeParse('900123456').success).toBe(true);     // NIT, 9
        expect(rfcOpcionalSchema.safeParse('ABCDEFGHIJKL').success).toBe(false); // 12 sin forma de RFC
        expect(problemaDelRfcYRegimen('900123456', null)).toBeNull();
        expect(problemaDelRfcYRegimen('900123456', '601')).not.toBeNull();
        expect(problemaDelRfcYRegimen('ABC123', null)).not.toBeNull();       // corto: ni RFC ni NIT
    });

    it('clientes y proveedores lo exigen al darse de alta', () => {
        const base = { id: '00000000-0000-4000-8000-000000000001', name: 'Ferretería' };
        expect(createCustomerSchema.safeParse({ ...base, type: 'BUSINESS', taxId: 'ABC123' }).success).toBe(false);
        expect(createCustomerSchema.safeParse({ ...base, type: 'BUSINESS', taxId: 'ABC010203XY9' }).success).toBe(true);
        expect(createSupplierSchema.safeParse({ ...base, taxId: 'ABC123' }).success).toBe(false);
        expect(createSupplierSchema.safeParse({ ...base, taxId: 'ABC010203XY9' }).success).toBe(true);
    });
});
