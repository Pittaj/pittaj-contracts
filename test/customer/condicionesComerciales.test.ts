import { describe, it, expect } from 'vitest';
import {
    condicionesDelCliente, textoDeCondicion, vencimientoConCondicion, guardarCondicionDePagoSchema,
} from '../../src/customer/condicionesComerciales';

const grupo = { priceListId: 'lista-grupo', paymentTermId: 'c30', topeDeCredito: 50000, activo: true };
const condiciones = [{ id: 'c30', dias: 30 }, { id: 'c15', dias: 15 }];

describe('condicionesDelCliente (V-8)', () => {
    it('lo propio del cliente gana sobre el grupo', () => {
        const r = condicionesDelCliente(
            { comercial: { priceListId: 'mia', groupId: 'g', paymentTermId: 'c15' }, creditConfig: { creditEnabled: true, creditLimit: 1000, creditDays: 7 } },
            grupo, condiciones,
        );
        expect(r).toMatchObject({ priceListId: 'mia', origenLista: 'cliente', paymentTermId: 'c15', origenCondicion: 'cliente', diasDeCredito: 15, topeDeCredito: 1000 });
    });

    it('sin lo propio, toma lo del grupo', () => {
        const r = condicionesDelCliente({ comercial: { priceListId: null, groupId: 'g', paymentTermId: null }, creditConfig: { creditEnabled: false, creditLimit: 0, creditDays: 0 } }, grupo, condiciones);
        expect(r).toMatchObject({ priceListId: 'lista-grupo', origenLista: 'grupo', paymentTermId: 'c30', diasDeCredito: 30, topeDeCredito: 50000 });
    });

    it('un grupo inactivo no cuenta: queda lo general y los días del crédito', () => {
        const r = condicionesDelCliente({ creditConfig: { creditEnabled: true, creditLimit: null, creditDays: 10 } }, { ...grupo, activo: false }, condiciones);
        expect(r).toMatchObject({ priceListId: null, origenLista: 'general', paymentTermId: null, diasDeCredito: 10, topeDeCredito: null });
    });
});

describe('condiciones de pago', () => {
    it('textos', () => {
        expect(textoDeCondicion({ dias: 0, descuentoPct: null, diasDescuento: null })).toBe('Contado');
        expect(textoDeCondicion({ dias: 30, descuentoPct: 2, diasDescuento: 10 })).toBe('30 días · 2 % a 10 días');
    });
    it('vencimiento cruza el mes', () => {
        expect(vencimientoConCondicion('2026-12-20', 15)).toBe('2027-01-04');
    });
    it('el pronto pago pide los dos datos y no pasa del plazo', () => {
        const base = { id: '550e8400-e29b-41d4-a716-446655440000', nombre: '30 días', dias: 30 };
        expect(guardarCondicionDePagoSchema.safeParse({ ...base, descuentoPct: 2 }).success).toBe(false);
        expect(guardarCondicionDePagoSchema.safeParse({ ...base, descuentoPct: 2, diasDescuento: 40 }).success).toBe(false);
        expect(guardarCondicionDePagoSchema.safeParse({ ...base, descuentoPct: 2, diasDescuento: 10 }).success).toBe(true);
    });
});
