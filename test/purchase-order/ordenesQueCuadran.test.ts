/** plan-orden-de-compra-aparte · El espejo C# (`OrdenesQueCuadranTests.cs`) lleva los mismos casos. */
import { describe, expect, it } from 'vitest';
import { ordenesQueCuadran, type OrdenAbiertaParaCuadrar } from '../../src/purchase-order/index.js';

const uno: OrdenAbiertaParaCuadrar = { id: 'o1', orderNumber: 'OC-00001', expectedDate: '2026-12-10', renglones: [{ id: 'l1', productId: 'aceite', pendiente: 40 }, { id: 'l2', productId: 'arroz', pendiente: 0 }] };
const dos: OrdenAbiertaParaCuadrar = { id: 'o2', orderNumber: 'OC-00002', expectedDate: '2026-12-05', renglones: [{ id: 'l3', productId: 'aceite', pendiente: 10 }, { id: 'l4', productId: 'arroz', pendiente: 30 }] };
const tres: OrdenAbiertaParaCuadrar = { id: 'o3', orderNumber: 'OC-00003', expectedDate: '2026-12-01', renglones: [{ id: 'l5', productId: 'azucar', pendiente: 5 }] };

describe('ordenesQueCuadran', () => {
    it('la que más conceptos cubre primero, y solo renglones con pendiente', () => {
        const r = ordenesQueCuadran([{ productId: 'aceite' }, { productId: 'arroz' }, { productId: null }], [uno, dos, tres]);
        expect(r.map((o) => o.orderNumber)).toEqual(['OC-00002', 'OC-00001']);
        expect(r[0]!.asignacion).toEqual([{ concepto: 0, purchaseOrderLineId: 'l3' }, { concepto: 1, purchaseOrderLineId: 'l4' }]);
        expect(r[1]!.asignacion).toEqual([{ concepto: 0, purchaseOrderLineId: 'l1' }]);
    });

    it('a empate desempata la que debía llegar antes', () => {
        expect(ordenesQueCuadran([{ productId: 'aceite' }], [uno, dos]).map((o) => o.orderNumber)).toEqual(['OC-00002', 'OC-00001']);
    });

    it('dos conceptos del mismo producto no usan el mismo renglón', () => {
        expect(ordenesQueCuadran([{ productId: 'aceite' }, { productId: 'aceite' }], [uno])[0]!.conceptosQueCuadran).toBe(1);
    });
});
