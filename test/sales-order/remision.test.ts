import { describe, expect, it } from 'vitest';
import {
    avanceDelPedido,
    deudaDeRemision,
    folioDeRemision,
    importesDeRenglonDeRemision,
    remisionEntraEnLaVista,
    semillaDeSalidaDeRemision,
    surtirSchema,
} from '../../src/sales-order/index.js';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

describe('V5 · la remisión', () => {
    it('folio y semilla de la salida', () => {
        expect(folioDeRemision(7)).toBe('REM-00007');
        expect(semillaDeSalidaDeRemision('r1', 'l1')).toBe('stock:delivery:r1:l1');
    });

    it('el avance se deriva de las remisiones vivas', () => {
        const lineas = [{ id: A, quantity: 10 }, { id: B, quantity: 4 }];
        expect(avanceDelPedido(lineas, []).surtido).toBe('NADA');
        const una = { status: 'ACTIVE', lines: [{ orderLineId: A, quantity: 6 }] };
        const av = avanceDelPedido(lineas, [una]);
        expect(av.surtido).toBe('PARCIAL');
        expect(av.renglones[0]).toEqual({ orderLineId: A, pedido: 10, surtido: 6, pendiente: 4 });
        const resto = { status: 'ACTIVE', lines: [{ orderLineId: A, quantity: 4 }, { orderLineId: B, quantity: 5 }] };
        expect(avanceDelPedido(lineas, [una, resto]).surtido).toBe('TODO');
        expect(avanceDelPedido(lineas, [una, resto]).renglones[1].pendiente).toBe(0);
        // Cancelar la remisión regresa el avance.
        expect(avanceDelPedido(lineas, [{ ...una, status: 'CANCELLED' }]).surtido).toBe('NADA');
    });

    it('se debe lo remitido sin factura, nunca lo pedido', () => {
        expect(deudaDeRemision({ status: 'ACTIVE', directSaleId: null, totalAmount: 116 })).toBe(116);
        expect(deudaDeRemision({ status: 'ACTIVE', directSaleId: 'f1', totalAmount: 116 })).toBe(0);
        expect(deudaDeRemision({ status: 'CANCELLED', directSaleId: null, totalAmount: 116 })).toBe(0);
        expect(remisionEntraEnLaVista('por-facturar', { status: 'ACTIVE', directSaleId: null })).toBe(true);
        expect(remisionEntraEnLaVista('facturadas', { status: 'ACTIVE', directSaleId: null })).toBe(false);
    });

    it('los importes son los del renglón del pedido', () => {
        expect(importesDeRenglonDeRemision({ quantity: 2, unitPriceAmount: 100, discountPercent: 10, taxPercent: 0.16, taxIncluded: false }))
            .toEqual({ subtotalAmount: 200, discountAmount: 20, taxAmount: 28.8, totalAmount: 208.8 });
        expect(importesDeRenglonDeRemision({ quantity: 1, unitPriceAmount: 116, discountPercent: 0, taxPercent: 16, taxIncluded: true }))
            .toEqual({ subtotalAmount: 100, discountAmount: 0, taxAmount: 16, totalAmount: 116 });
    });

    it('surtir del pedido pide el renglón; suelta pide cliente y precio', () => {
        expect(surtirSchema.safeParse({ salesOrderId: A, lines: [{ quantity: 1 }] }).success).toBe(false);
        expect(surtirSchema.safeParse({ salesOrderId: A, lines: [{ orderLineId: B, quantity: 1 }] }).success).toBe(true);
        expect(surtirSchema.safeParse({ lines: [{ productId: 'p', productName: 'X', unitPriceAmount: 1, quantity: 1 }] }).success).toBe(false);
        expect(surtirSchema.safeParse({ customerId: A, lines: [{ productId: 'p', productName: 'X', unitPriceAmount: 1, quantity: 1 }] }).success).toBe(true);
    });
});
