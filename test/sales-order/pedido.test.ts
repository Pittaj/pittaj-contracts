import { describe, expect, it } from 'vitest';
import {
    SALES_ORDER_STATUSES,
    TRANSICIONES_DEL_PEDIDO,
    ETIQUETA_DEL_ESTADO_DEL_PEDIDO,
    cotizacionVencida,
    folioDeCotizacion,
    folioDePedido,
    pedidoAbierto,
    pedidoEditable,
    vigenciaPorOmision,
    createSalesOrderSchema,
} from '../../src/sales-order/index.js';

describe('V2 · el pedido en cinco estados', () => {
    it('cada estado tiene su nombre y nadie va a Surtido a mano', () => {
        for (const s of SALES_ORDER_STATUSES) expect(ETIQUETA_DEL_ESTADO_DEL_PEDIDO[s]).toBeTruthy();
        const destinos = Object.values(TRANSICIONES_DEL_PEDIDO).flat();
        expect(destinos).not.toContain('PARTIALLY_FULFILLED');
        expect(destinos).not.toContain('FULFILLED');
        expect(TRANSICIONES_DEL_PEDIDO.CLOSED).toEqual([]);
        expect(TRANSICIONES_DEL_PEDIDO.PARTIALLY_FULFILLED).toEqual(['CLOSED']);
    });

    it('se edita como cotización o pedido; está abierto mientras falte surtir', () => {
        expect(pedidoEditable('QUOTED')).toBe(true);
        expect(pedidoEditable('PARTIALLY_FULFILLED')).toBe(false);
        expect(pedidoAbierto('PARTIALLY_FULFILLED')).toBe(true);
        expect(pedidoAbierto('QUOTED')).toBe(false);
    });

    it('folios COT y PED, y la vigencia', () => {
        expect(folioDeCotizacion(7)).toBe('COT-00007');
        expect(folioDePedido(12)).toBe('PED-00012');
        expect(vigenciaPorOmision(new Date('2026-12-25T18:00:00Z'))).toBe('2027-01-09');
        expect(cotizacionVencida('QUOTED', '2026-12-24', '2026-12-25')).toBe(true);
        expect(cotizacionVencida('CONFIRMED', '2026-12-24', '2026-12-25')).toBe(false);
    });

    it('la web crea sin folio; la nube lo pone', () => {
        const r = createSalesOrderSchema.safeParse({
            id: '0f8fad5b-d9cb-469f-a165-70867728950e',
            customerId: 'c-1',
            locationId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
        });
        expect(r.success).toBe(true);
    });
});
