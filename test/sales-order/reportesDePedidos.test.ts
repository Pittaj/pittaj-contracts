import { describe, it, expect } from 'vitest';
import { armarPedidosPorSurtir, armarRemitidoSinFacturar } from '../../src/sales-order/constants/reportes';

describe('V8 · reportes de lo que está en camino', () => {
    const ahora = new Date('2026-12-25T12:00:00Z');
    const nombre = (id: string) => ({ a: 'Ana', b: 'Beto' })[id] ?? '?';

    it('remitido sin facturar: por cliente, resta lo devuelto y cuenta las viejas', () => {
        const r = armarRemitidoSinFacturar(
            [
                { customerId: 'a', deliveredAt: '2026-11-01T00:00:00Z', totalAmount: 348, devuelto: 116 },
                { customerId: 'a', deliveredAt: '2026-12-20T00:00:00Z', totalAmount: 100, devuelto: 0 },
                { customerId: 'b', deliveredAt: '2026-12-24T00:00:00Z', totalAmount: 500, devuelto: 0 },
            ],
            nombre,
            ahora,
        );
        expect(r.filas.map((f) => [f.cliente, f.remisiones, f.importe])).toEqual([['Beto', 1, 500], ['Ana', 2, 332]]);
        expect(r.filas[1]!.dias).toBe(54);
        expect(r.importe).toBe(832);
        expect(r.viejas).toBe(1);
    });

    it('pedidos por surtir: lo que falta al precio del pedido; el surtido completo no sale', () => {
        const r = armarPedidosPorSurtir(
            [
                { id: 'p1', orderNumber: 'PED-00002', customerId: 'a', orderDate: '2026-12-10', lines: [{ id: 'l1', quantity: 5, totalAmount: 580 }] },
                { id: 'p2', orderNumber: 'PED-00001', customerId: 'b', orderDate: '2026-12-01', lines: [{ id: 'l2', quantity: 2, totalAmount: 200 }] },
            ],
            (id) => ({ l1: 3, l2: 2 })[id] ?? 0,
            nombre,
        );
        expect(r.filas).toEqual([{ id: 'p1', folio: 'PED-00002', cliente: 'Ana', fecha: '2026-12-10', avance: 60, pendiente: 232, total: 580 }]);
        expect(r.pendiente).toBe(232);
    });
});
