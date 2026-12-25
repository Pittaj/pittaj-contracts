/**
 * @fileoverview S1 · El saldo a favor del cliente — lo que el negocio le debe a él.
 * @module Contracts/CustomerPayment
 *
 * Nace cuando un documento queda con **saldo negativo**: el cliente pagó una factura o una
 * remisión y después devolvió parte de la mercancía (V7), o lo devuelto pasa de lo que faltaba
 * por pagar. Hasta S1 la cartera solo enseñaba lo que es mayor que cero y ese dinero desaparecía
 * de todas las pantallas, aunque la póliza sí abonara Clientes.
 *
 * **No se guarda: se deriva** (§4 de la paridad). Es lo que sobra en cada documento —lo cobrado y
 * lo devuelto menos lo que se debía—, y cuando S2 lo aplique a otra deuda o lo reembolse, esa
 * aplicación baja el sobrante del documento y el saldo a favor se va solo.
 *
 * El espejo en C# es `SaldoAFavor` en `Pittaj.Application/CustomerPayment` — la misma aritmética.
 */

/** Por debajo de medio centavo un saldo es cero: es redondeo, no dinero. */
export const SALDO_A_FAVOR_EPSILON = 0.005;

const redondear = (n: number): number => Math.round(n * 100) / 100;

/**
 * Lo que un cliente debe, lo que tiene a favor y el neto, a partir del saldo de cada uno de sus
 * documentos (positivo = lo debe; negativo = lo pagó de más).
 *
 * El **neto** es lo que de verdad debe: con $500 por cobrar de una factura y $116 a favor de
 * otra, debe $384. Es el que decide el tope de crédito.
 */
export function separarSaldos(saldos: readonly number[]): { readonly debe: number; readonly aFavor: number; readonly neto: number } {
    let debe = 0;
    let aFavor = 0;
    for (const s of saldos) {
        if (s > SALDO_A_FAVOR_EPSILON) debe += s;
        else if (s < -SALDO_A_FAVOR_EPSILON) aFavor += -s;
    }
    debe = redondear(debe);
    aFavor = redondear(aFavor);
    return { debe, aFavor, neto: redondear(debe - aFavor) };
}
