/**
 * plan-orden-de-compra-aparte · C0. Los mismos casos viven en
 * `Pittaj.Tests/Domain/AvanceDeLaOrdenTests.cs`: si cambias uno, cambia el otro.
 */
import { describe, expect, it } from 'vitest';
import { avanceDeLaOrden, type RenglonDeCompraParaAvance } from '../../src/purchase-order/avanceDeLaOrden';
import { ordenesQueCuadran } from '../../src/purchase-order/ordenesQueCuadran';
import { createPurchaseOrderSchema, purchaseFromOrderSchema } from '../../src/purchase-order/schemas/purchaseOrder.schema';

// 40 cajas de aceite y 30 bultos de arroz.
const renglones = [
    { id: 'aceite', quantity: 40, unitFactor: 1 },
    { id: 'arroz', quantity: 30, unitFactor: 1 },
];
const compra = (linea: string, quantity: number, qtyReceived: number, extra: Partial<RenglonDeCompraParaAvance> = {}): RenglonDeCompraParaAvance => ({
    purchaseOrderLineId: linea, quantity, qtyReceived, unitFactor: 1, closed: false, cancelled: false, ...extra,
});
const avance = (status: 'DRAFT' | 'SENT' | 'CANCELLED', comprasDeLaOrden: RenglonDeCompraParaAvance[], cerradaConFaltante = false) =>
    avanceDeLaOrden({ status, cerradaConFaltante, renglones, comprasDeLaOrden });

describe('avanceDeLaOrden', () => {
    it('un borrador es borrador y no espera nada', () => {
        const a = avance('DRAFT', []);
        expect(a.estado).toBe('BORRADOR');
        expect(a.hayPorLlegar).toBe(false);
    });

    it('enviada sin compras: todo pendiente y por llegar', () => {
        const a = avance('SENT', []);
        expect(a.estado).toBe('ENVIADA');
        expect(a.renglones.map((r) => [r.pendiente, r.porLlegar])).toEqual([[40, 40], [30, 30]]);
        expect(a.hayPorLlegar).toBe(true);
    });

    it('llegó el aceite: en curso, falta el arroz', () => {
        const a = avance('SENT', [compra('aceite', 40, 40)]);
        expect(a.estado).toBe('EN_CURSO');
        expect(a.renglones[0]).toMatchObject({ comprado: 40, recibido: 40, pendiente: 0, porLlegar: 0 });
        expect(a.renglones[1]).toMatchObject({ comprado: 0, pendiente: 30, porLlegar: 30 });
        expect(a.fraccionComprada).toBeCloseTo(40 / 70, 4);
    });

    it('dos entregas que completan: completa, aunque el CFDI del arroz llegó antes que el arroz', () => {
        const a = avance('SENT', [compra('aceite', 40, 40), compra('arroz', 30, 0)]);
        expect(a.estado).toBe('COMPLETA');
        // Ya es compra, pero el arroz sigue en camino.
        expect(a.renglones[1]).toMatchObject({ comprado: 30, recibido: 0, pendiente: 0, porLlegar: 30 });
        expect(a.hayPorLlegar).toBe(true);
    });

    it('cerrada con faltante: lo que no es compra deja de estar en camino', () => {
        const a = avance('SENT', [compra('aceite', 40, 40)], true);
        expect(a.estado).toBe('CERRADA_CON_FALTANTE');
        expect(a.renglones[1]).toMatchObject({ pendiente: 0, porLlegar: 0 });
        expect(a.hayPorLlegar).toBe(false);
    });

    it('un renglón de compra cerrado con faltante tampoco se espera', () => {
        const a = avance('SENT', [compra('aceite', 40, 25, { closed: true }), compra('arroz', 30, 30)]);
        expect(a.estado).toBe('COMPLETA');
        expect(a.renglones[0]).toMatchObject({ recibido: 25, porLlegar: 0 });
    });

    it('las compras canceladas no cuentan', () => {
        const a = avance('SENT', [compra('aceite', 40, 40, { cancelled: true })]);
        expect(a.estado).toBe('ENVIADA');
    });

    it('se compara en unidad base: 2 cajas de 20 completan 40 piezas', () => {
        const a = avanceDeLaOrden({
            status: 'SENT',
            cerradaConFaltante: false,
            renglones: [{ id: 'aceite', quantity: 40, unitFactor: 1 }],
            comprasDeLaOrden: [compra('aceite', 2, 2, { unitFactor: 20 })],
        });
        expect(a.estado).toBe('COMPLETA');
    });

    it('cancelada: nada por llegar', () => {
        const a = avance('CANCELLED', []);
        expect(a.estado).toBe('CANCELADA');
        expect(a.hayPorLlegar).toBe(false);
    });
});

describe('createPurchaseOrderSchema', () => {
    const base = {
        id: '00000000-0000-4000-8000-000000000001',
        supplierId: '00000000-0000-4000-8000-000000000002',
        supplierName: 'Abarrotes del Valle',
        warehouseId: '00000000-0000-4000-8000-000000000003',
        lines: [{ productName: 'Aceite 1 L', quantity: 40, unitCost: 300, taxPercent: 0.16 }],
    };

    it('acepta lo mínimo y nace como borrador manual', () => {
        const r = createPurchaseOrderSchema.parse(base);
        expect(r.source).toBe('MANUAL');
        expect(r.enviar).toBe(false);
    });

    it('no acepta importes de entrada', () => {
        expect(() => createPurchaseOrderSchema.parse({ ...base, totalAmount: 1 })).toThrow();
    });

    it('pide al menos un renglón', () => {
        expect(() => createPurchaseOrderSchema.parse({ ...base, lines: [] })).toThrow();
    });
});

describe('purchaseFromOrderSchema', () => {
    const linea = { purchaseOrderLineId: '00000000-0000-4000-8000-000000000009', quantity: 40 };
    const compra = '00000000-0000-4000-8000-000000000010';

    it('recibir pide el id de la recepción', () => {
        expect(() => purchaseFromOrderSchema.parse({ purchaseId: compra, lines: [linea] })).toThrow(/recepción/);
        expect(purchaseFromOrderSchema.parse({ purchaseId: compra, receptionId: compra, lines: [linea] }).recibir).toBe(true);
    });

    it('sin recibir, la compra nace con su CFDI', () => {
        expect(() => purchaseFromOrderSchema.parse({ purchaseId: compra, recibir: false, lines: [linea] })).toThrow(/CFDI/);
        expect(purchaseFromOrderSchema.parse({ purchaseId: compra, recibir: false, invoice: { uuid: 'ABC' }, lines: [linea] }).recibir).toBe(false);
    });
});

describe('ordenesQueCuadran', () => {
    const orden = (id: string, fecha: string | null, renglones: { id: string; productId: string; pendiente: number }[]) => ({ id, orderNumber: id, expectedDate: fecha, renglones });

    it('propone la orden que cubre más conceptos, y asigna cada concepto a su renglón pendiente', () => {
        const r = ordenesQueCuadran(
            [{ productId: 'aceite' }, { productId: 'arroz' }, { productId: null }],
            [
                orden('OC-1', '2026-12-01', [{ id: 'a1', productId: 'aceite', pendiente: 40 }]),
                orden('OC-2', '2026-12-09', [{ id: 'a2', productId: 'aceite', pendiente: 40 }, { id: 'r2', productId: 'arroz', pendiente: 30 }]),
            ],
        );
        expect(r.map((o) => o.orderNumber)).toEqual(['OC-2', 'OC-1']);
        expect(r[0]!.asignacion).toEqual([{ concepto: 0, purchaseOrderLineId: 'a2' }, { concepto: 1, purchaseOrderLineId: 'r2' }]);
    });

    it('lo que ya no está pendiente no cuadra; a igual cobertura, la que debía llegar antes', () => {
        const r = ordenesQueCuadran(
            [{ productId: 'aceite' }],
            [
                orden('OC-3', '2026-12-09', [{ id: 'x', productId: 'aceite', pendiente: 5 }]),
                orden('OC-4', '2026-12-01', [{ id: 'y', productId: 'aceite', pendiente: 5 }]),
                orden('OC-5', '2026-11-01', [{ id: 'z', productId: 'aceite', pendiente: 0 }]),
            ],
        );
        expect(r.map((o) => o.orderNumber)).toEqual(['OC-4', 'OC-3']);
    });
});
