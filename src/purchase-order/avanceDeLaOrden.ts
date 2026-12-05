/**
 * @fileoverview plan-orden-de-compra-aparte · C0 · El estado y el avance de una orden de compra.
 * @module Contracts/PurchaseOrder
 *
 * La orden es una **petición** (OC-1): no es deuda, no hace póliza, no mueve inventario. Lo que
 * dice cuánto se ha comprado y cuánto falta **no se guarda en la orden**: se deriva de los renglones
 * de las compras que salieron de ella (OC-3, §4 del mandato). Una orden da una o varias compras;
 * cada renglón de compra apunta al renglón de la orden con `purchaseOrderLineId`.
 *
 * Lo único que se guarda es la decisión de una persona: borrador, enviada, cancelada y —a mano—
 * «cerrar con faltante» (OC-6). Lo demás sale de aquí, igual en la nube y en el escritorio.
 *
 * Las cantidades se comparan en **unidad base** (`cantidad × factor`): se puede pedir por caja y
 * recibir la compra por pieza.
 *
 * Espejo literal en C#: `Pittaj.Domain/Purchasing/AvanceDeLaOrden.cs`, con los mismos casos.
 */

/** Lo que se guarda: la decisión de una persona. */
export const PURCHASE_ORDER_STATUSES = ['DRAFT', 'SENT', 'CANCELLED'] as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

/** Lo que se enseña: derivado de lo guardado y de las compras de la orden. */
export const ESTADOS_DE_LA_ORDEN = ['BORRADOR', 'ENVIADA', 'EN_CURSO', 'COMPLETA', 'CERRADA_CON_FALTANTE', 'CANCELADA'] as const;
export type EstadoDeLaOrden = (typeof ESTADOS_DE_LA_ORDEN)[number];

/** Un renglón de la orden, lo que el avance necesita. */
export interface RenglonDeOrdenParaAvance {
    readonly id: string;
    /** Pedido, en la unidad de la orden. */
    readonly quantity: number;
    /** Unidades base por 1 de la unidad de la orden. */
    readonly unitFactor: number;
}

/** Un renglón de compra que salió de la orden. */
export interface RenglonDeCompraParaAvance {
    /** El renglón de la orden de donde salió. Sin él, el renglón no cuenta para ninguna orden. */
    readonly purchaseOrderLineId: string | null;
    /** En la unidad de la compra. */
    readonly quantity: number;
    readonly qtyReceived: number;
    readonly unitFactor: number;
    /** Lo que falta de ese renglón se cerró a propósito: ya no se espera. */
    readonly closed: boolean;
    /** Las compras canceladas no cuentan. */
    readonly cancelled: boolean;
}

export interface AvanceDeRenglon {
    readonly purchaseOrderLineId: string;
    /** Todo en unidad base. */
    readonly pedido: number;
    /** Lo que ya es compra (llegó o lo cobra un CFDI). */
    readonly comprado: number;
    readonly recibido: number;
    /** Lo que todavía no es compra. Cero si la orden se cerró con faltante. */
    readonly pendiente: number;
    /** Lo que se espera que llegue: lo pendiente más lo comprado que no ha llegado y no se cerró. */
    readonly porLlegar: number;
}

export interface AvanceDeLaOrden {
    readonly estado: EstadoDeLaOrden;
    readonly renglones: readonly AvanceDeRenglon[];
    /** De 0 a 1, por cantidad base comprada sobre pedida (con tope por renglón). */
    readonly fraccionComprada: number;
    /** ¿Queda algo que se espera? Es lo que pone a la orden en «Por llegar». */
    readonly hayPorLlegar: boolean;
}

const EPS = 1e-9;
const redondear = (n: number): number => Math.round((n + Number.EPSILON) * 10000) / 10000;

/**
 * El avance de una orden. `cerradaConFaltante` es la marca que pone una persona (OC-6); una orden
 * cuyo todo ya es compra está COMPLETA aunque alguien la haya cerrado.
 */
export function avanceDeLaOrden(input: {
    readonly status: PurchaseOrderStatus;
    readonly cerradaConFaltante: boolean;
    readonly renglones: readonly RenglonDeOrdenParaAvance[];
    readonly comprasDeLaOrden: readonly RenglonDeCompraParaAvance[];
}): AvanceDeLaOrden {
    const vivos = input.comprasDeLaOrden.filter((c) => !c.cancelled && c.purchaseOrderLineId);
    const abierta = input.status === 'SENT' && !input.cerradaConFaltante;

    const renglones = input.renglones.map((r): AvanceDeRenglon => {
        const suyos = vivos.filter((c) => c.purchaseOrderLineId === r.id);
        const base = (q: number, f: number) => q * (f > 0 ? f : 1);
        const pedido = redondear(base(r.quantity, r.unitFactor));
        const comprado = redondear(suyos.reduce((s, c) => s + base(c.quantity, c.unitFactor), 0));
        const recibido = redondear(suyos.reduce((s, c) => s + base(Math.min(Math.max(c.qtyReceived, 0), c.quantity), c.unitFactor), 0));
        const pendiente = abierta ? redondear(Math.max(0, pedido - comprado)) : 0;
        const enCompras = redondear(
            suyos.filter((c) => !c.closed).reduce((s, c) => s + base(Math.max(0, c.quantity - Math.max(c.qtyReceived, 0)), c.unitFactor), 0),
        );
        return {
            purchaseOrderLineId: r.id,
            pedido,
            comprado,
            recibido,
            pendiente,
            porLlegar: input.status === 'CANCELLED' ? 0 : redondear(pendiente + enCompras),
        };
    });

    const totalPedido = renglones.reduce((s, r) => s + r.pedido, 0);
    const totalComprado = renglones.reduce((s, r) => s + Math.min(r.comprado, r.pedido), 0);
    const fraccionComprada = totalPedido > EPS ? Math.min(1, totalComprado / totalPedido) : 0;
    const completa = renglones.length > 0 && renglones.every((r) => r.comprado + EPS >= r.pedido);
    const algo = renglones.some((r) => r.comprado > EPS);

    let estado: EstadoDeLaOrden;
    if (input.status === 'CANCELLED') estado = 'CANCELADA';
    else if (input.status === 'DRAFT') estado = 'BORRADOR';
    else if (completa) estado = 'COMPLETA';
    else if (input.cerradaConFaltante) estado = 'CERRADA_CON_FALTANTE';
    else if (algo) estado = 'EN_CURSO';
    else estado = 'ENVIADA';

    return {
        estado,
        renglones,
        fraccionComprada: redondear(fraccionComprada),
        hayPorLlegar: renglones.some((r) => r.porLlegar > EPS),
    };
}

/** Las palabras de cada estado, las mismas en la web y en el escritorio. */
export const NOMBRE_DEL_ESTADO_DE_LA_ORDEN: Readonly<Record<EstadoDeLaOrden, string>> = {
    BORRADOR: 'Borrador',
    ENVIADA: 'Enviada',
    EN_CURSO: 'En curso',
    COMPLETA: 'Completa',
    CERRADA_CON_FALTANTE: 'Cerrada con faltante',
    CANCELADA: 'Cancelada',
};

/** Prefijo del folio. En una computadora va con su marca: `OC-T2-00001`. */
export const PURCHASE_ORDER_PREFIX = 'OC-';
