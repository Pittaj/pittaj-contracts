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

/**
 * S2 · El cobro que **usa** el saldo a favor: forma de pago COMPENSATION (c_FormaPago 17 del SAT).
 *
 * Es un cobro como cualquiera —se aplica a la factura o remisión que se quiere bajar y su complemento
 * de pago sale con forma 17—, pero no entra dinero: su póliza es Clientes contra Clientes, no toca la
 * caja ni el banco, y no pasa de lo que el cliente tiene a favor. Lo que usa se come sus documentos a
 * favor de lo más viejo a lo más nuevo (se deriva al leer, §4).
 */
export const COMPENSATION_PAYMENT_TYPE = 'COMPENSATION';

/** c_FormaPago del SAT para la compensación. */
export const FORMA_SAT_COMPENSACION = '17';

/** ¿Es un cobro que usa saldo a favor (no entra dinero)? */
export const esCompensacion = (paymentMethodType: string | null | undefined): boolean =>
    (paymentMethodType ?? '').trim().toUpperCase() === COMPENSATION_PAYMENT_TYPE;
