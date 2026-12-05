/**
 * @fileoverview plan-orden-de-compra-aparte · C0 (regla A′) · Cuánto se debe de una compra.
 * @module Contracts/Purchase
 *
 * En una compra hay tres hechos que no dependen uno del otro, y cada uno manda sobre algo:
 *
 * - **Lo recibido** manda sobre el inventario (y el costo de lo vendido).
 * - **El CFDI** manda sobre lo que se debe: vale desde que se timbra, no desde que llega la
 *   mercancía (el proveedor acumula al facturar, enviar o cobrar, lo que pase primero: LISR art. 17).
 * - **Lo pagado** manda sobre el IVA acreditable (LIVA art. 5o.): eso ya lo hacen las pólizas de pago.
 *
 * De ahí la regla:
 *
 * - **Sin CFDI** se debe lo recibido, al precio pactado: lo que no llegó no se debe, esté
 *   pendiente o cerrado con faltante.
 * - **Con CFDI** se debe lo que dice el CFDI, haya llegado o no la mercancía. Lo facturado que no
 *   ha llegado es **mercancía facturada por recibir**: se espera, o se pide nota de crédito.
 *
 * Antes de esta regla lo que se debía era el total **pedido** en cuanto entraba la primera caja:
 * se pedían 40 cajas de aceite y 30 bultos de arroz, llegaba el aceite, el arroz se cerraba con
 * faltante y cuentas por pagar decía $20,880 en vez de $13,920.
 *
 * Espejo literal en C#: `Pittaj.Domain/Purchasing/DeudaDeLaCompra.cs`, con los mismos casos.
 */

/** Lo que la regla necesita de cada renglón. */
export interface RenglonParaDeuda {
    /** Pedido, en la unidad de compra. */
    readonly quantity: number;
    /** Recibido acumulado (las recepciones vivas). */
    readonly qtyReceived: number;
    /** Importe del renglón por lo pedido, con impuestos. */
    readonly totalAmount: number;
}

export interface DeudaDeLaCompra {
    /** El total del documento por lo pedido (o lo que dice su CFDI). */
    readonly pedido: number;
    /** La parte del total que ya llegó. */
    readonly recibido: number;
    /** Lo que se le debe al proveedor antes de notas y pagos. */
    readonly deuda: number;
    /** Con CFDI: lo facturado que no ha llegado. Sin CFDI siempre es 0. */
    readonly facturadoPorRecibir: number;
    readonly conCfdi: boolean;
}

const redondear = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/** ¿La compra trae su comprobante? Mismo criterio que el dominio (`amparadoPorCfdi`): UUID o folio. */
export function compraConCfdi(c: { readonly invoiceUuid?: string | null; readonly invoiceFolio?: string | null }): boolean {
    return Boolean((c.invoiceUuid ?? '').trim() || (c.invoiceFolio ?? '').trim());
}

/**
 * Qué parte del documento ya llegó, de 0 a 1, pesada por importe: 40 cajas de $348 pesan más que
 * 30 bultos de $232. Lo recibido de más no cuenta (el tope es lo pedido). Un documento sin
 * importe se considera completo.
 */
export function fraccionRecibida(renglones: readonly RenglonParaDeuda[]): number {
    let total = 0;
    let llego = 0;
    for (const r of renglones) {
        if (!(r.quantity > 0)) continue;
        total += r.totalAmount;
        llego += (r.totalAmount * Math.min(Math.max(r.qtyReceived, 0), r.quantity)) / r.quantity;
    }
    if (Math.abs(total) < 0.005) return 1;
    return Math.min(1, Math.max(0, llego / total));
}

/**
 * Lo que se debe de una compra (regla A′). `totalAmount` es el del documento: ya trae las
 * retenciones y los impuestos locales (D1), así que la parte recibida se saca **en proporción**
 * y las retenciones se reparten igual.
 */
export function deudaDeLaCompra(input: {
    readonly totalAmount: number;
    readonly conCfdi: boolean;
    readonly renglones: readonly RenglonParaDeuda[];
}): DeudaDeLaCompra {
    const pedido = redondear(input.totalAmount);
    const recibido = redondear(pedido * fraccionRecibida(input.renglones));
    if (input.conCfdi) {
        return { pedido, recibido, deuda: pedido, facturadoPorRecibir: redondear(Math.max(0, pedido - recibido)), conCfdi: true };
    }
    return { pedido, recibido, deuda: recibido, facturadoPorRecibir: 0, conCfdi: false };
}

/**
 * Lo pagado de más sobre lo que se debe: pagaste todo el pedido y no llegó todo, o el proveedor te
 * dio nota de crédito después del pago. Es un saldo **a tu favor**, nunca deuda negativa.
 */
export function saldoAFavor(deuda: number, notas: number, pagado: number): number {
    return Math.max(0, redondear(pagado - (deuda + notas)));
}

/**
 * Reparte un importe en cortes que suman exacto, para las pólizas por recepción: cada corte es
 * `round(importe × F_i) − round(importe × F_{i−1})`, con `F` la fracción **acumulada**. Así la suma
 * de las pólizas de una compra es su total al centavo, por más recepciones que tenga.
 */
export function cortesAcumulados(importe: number, acumuladas: readonly number[]): number[] {
    const cortes: number[] = [];
    let previo = 0;
    for (const f of acumuladas) {
        const hasta = redondear(importe * Math.min(1, Math.max(0, f)));
        cortes.push(redondear(hasta - previo));
        previo = hasta;
    }
    return cortes;
}
