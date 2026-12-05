/**
 * plan-orden-de-compra-aparte · C0 (regla A′). Los mismos casos viven en
 * `Pittaj.Tests/Domain/DeudaDeLaCompraTests.cs`: si cambias uno, cambia el otro.
 */
import { describe, expect, it } from 'vitest';
import { compraConCfdi, cortesAcumulados, deudaDeLaCompra, fraccionRecibida, saldoAFavor } from '../../src/purchase/deudaDeLaCompra';

// 40 cajas de aceite a $348 con IVA ($13,920) y 30 bultos de arroz a $232 ($6,960).
const renglones = (aceite: number, arroz: number) => [
    { quantity: 40, qtyReceived: aceite, totalAmount: 13920 },
    { quantity: 30, qtyReceived: arroz, totalAmount: 6960 },
];

describe('deudaDeLaCompra (A′)', () => {
    it('sin CFDI se debe lo recibido: llegó el aceite, el arroz no', () => {
        expect(deudaDeLaCompra({ totalAmount: 20880, conCfdi: false, renglones: renglones(40, 0) })).toEqual({
            pedido: 20880, recibido: 13920, deuda: 13920, facturadoPorRecibir: 0, conCfdi: false,
        });
    });

    it('sin CFDI y todo recibido, se debe todo', () => {
        expect(deudaDeLaCompra({ totalAmount: 20880, conCfdi: false, renglones: renglones(40, 30) }).deuda).toBe(20880);
    });

    it('con CFDI se debe lo facturado aunque no haya llegado, y lo que falta queda «por recibir»', () => {
        expect(deudaDeLaCompra({ totalAmount: 20880, conCfdi: true, renglones: renglones(40, 0) })).toEqual({
            pedido: 20880, recibido: 13920, deuda: 20880, facturadoPorRecibir: 6960, conCfdi: true,
        });
    });

    it('con CFDI antes que la mercancía: se debe todo y todo está por recibir', () => {
        const d = deudaDeLaCompra({ totalAmount: 20880, conCfdi: true, renglones: renglones(0, 0) });
        expect([d.deuda, d.recibido, d.facturadoPorRecibir]).toEqual([20880, 0, 20880]);
    });

    it('las retenciones se reparten en proporción: un total neto de $9,000 con la mitad recibida debe $4,500', () => {
        const d = deudaDeLaCompra({ totalAmount: 9000, conCfdi: false, renglones: [{ quantity: 2, qtyReceived: 1, totalAmount: 11600 }] });
        expect(d.deuda).toBe(4500);
    });

    it('lo recibido de más no cuenta por encima de lo pedido', () => {
        expect(fraccionRecibida([{ quantity: 10, qtyReceived: 12, totalAmount: 100 }])).toBe(1);
    });

    it('un documento sin importe se considera completo', () => {
        expect(fraccionRecibida([{ quantity: 0, qtyReceived: 0, totalAmount: 0 }])).toBe(1);
    });

    it('el CFDI se reconoce por UUID o por folio', () => {
        expect(compraConCfdi({ invoiceUuid: 'abc', invoiceFolio: null })).toBe(true);
        expect(compraConCfdi({ invoiceUuid: null, invoiceFolio: 'A-1' })).toBe(true);
        expect(compraConCfdi({ invoiceUuid: '  ', invoiceFolio: null })).toBe(false);
    });

    it('PUE pagada completa con faltante: saldo a tu favor por lo que no llegó', () => {
        expect(saldoAFavor(13920, 0, 20880)).toBe(6960);
        expect(saldoAFavor(13920, 0, 10000)).toBe(0);
    });

    it('los cortes por recepción suman exacto el total', () => {
        const cortes = cortesAcumulados(100, [1 / 3, 2 / 3, 1]);
        expect(cortes).toEqual([33.33, 33.34, 33.33]);
        expect(cortes.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 10);
    });
});
