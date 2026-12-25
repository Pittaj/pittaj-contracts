/**
 * @fileoverview Primitivas del dominio Devolución de venta (SalesReturn).
 * @module Contracts/SalesReturn/Primitives
 *
 * Espejo del agregado desktop Pittaj.Domain.SalesReturn.SalesReturn (ADR-007): documento
 * de egreso propio, ligado al ticket origen. Reingresa inventario y se resuelve en efectivo
 * (CASH) o nota de crédito (CREDIT_NOTE). Fuente única de los valores de enum del dominio.
 */

/**
 * Cómo se resuelve el importe de la devolución (espejo de ReturnResolution del desktop).
 *
 * Las tres se comportan distinto, y por eso son tres y no dos con una variante:
 * - `CASH` — sale del cajón (CASH_OUT/REFUND sobre la sesión).
 * - `CREDIT_NOTE` — no sale dinero: nace un saldo a favor del cliente.
 * - `TRANSFER` — sale del banco. **No toca la sesión de caja.** Mientras no existió, quien mandaba
 *   un SPEI lo capturaba como efectivo y el arqueo del turno cerraba con un sobrante exactamente de
 *   ese importe; si el cajón no tenía el efectivo, ni siquiera se podía devolver.
 */
export const RETURN_RESOLUTIONS = ['CASH', 'CREDIT_NOTE', 'TRANSFER', 'ACCOUNT'] as const;

/**
 * Las que se eligen en la caja. `ACCOUNT` (V7 de plan-ventas-completa) no está: es la de una devolución
 * **contra una remisión**, donde no sale dinero ni nace un saldo a favor, sino que baja lo que el cliente
 * debe por esa remisión (o por su factura, si ya se facturó). Solo la escribe «Devolver» de la remisión.
 */
export const RESOLUCIONES_DE_CAJA = ['CASH', 'CREDIT_NOTE', 'TRANSFER'] as const;

/** Cómo se dice cada resolución en pantalla. */
export const ETIQUETA_DE_RESOLUCION: Record<(typeof RETURN_RESOLUTIONS)[number], string> = {
    CASH: 'Efectivo',
    CREDIT_NOTE: 'Nota de crédito',
    TRANSFER: 'Transferencia',
    ACCOUNT: 'A su cuenta',
};

/**
 * V7 · Semilla del id del movimiento de entrada de un renglón devuelto contra una remisión. La misma en la
 * nube y en el escritorio: la devolución hecha sin internet no reingresa dos veces al subir.
 */
export function semillaDeReingresoDeRemision(returnId: string, lineId: string): string {
    return `stock:delivery-return:${returnId}:${lineId}`;
}

/** Un renglón remitido, con lo que ya se devolvió de él. */
export interface RenglonDevolvible {
    readonly id: string;
    readonly productName: string;
    readonly quantity: number;
    readonly devuelto: number;
}

/** Lo que aún se puede devolver de un renglón remitido. */
export function pendienteDeDevolver(r: RenglonDevolvible): number {
    return Math.max(0, Math.round((r.quantity - r.devuelto) * 10000) / 10000);
}

/**
 * V7 · Por qué no se puede devolver esto contra la remisión, o null si sí. La misma regla en las dos
 * plataformas (el escritorio la repite en `DevolucionDeRemision.Problema`).
 */
export function problemaParaDevolver(
    remision: { readonly deliveryNumber: string; readonly status: string; readonly lines: readonly RenglonDevolvible[] },
    pedido: readonly { readonly deliveryLineId: string; readonly quantity: number }[],
): string | null {
    if (remision.status !== 'ACTIVE') return `La remisión ${remision.deliveryNumber} está cancelada: no hay nada que devolver.`;
    const conCantidad = pedido.filter((p) => p.quantity > 0);
    if (conCantidad.length === 0) return 'Pon cuánto se devuelve de al menos un renglón.';
    for (const p of conCantidad) {
        const r = remision.lines.find((l) => l.id === p.deliveryLineId);
        if (!r) return 'Ese renglón no es de esta remisión.';
        const queda = pendienteDeDevolver(r);
        if (p.quantity > queda + 0.00005) {
            return queda <= 0
                ? `De ${r.productName} ya se devolvió todo.`
                : `De ${r.productName} solo se pueden devolver ${queda}.`;
        }
    }
    return null;
}

/**
 * C0 de plan-caja-sin-salir · Semilla del id del movimiento de banco de un reembolso por
 * transferencia. La misma en la nube y en el escritorio (`IdDeterminista.DeSemilla`): la devolución
 * hecha en un equipo y su salida en Bancos llegan a la nube por dos syncs distintos y no se duplican.
 */
export function semillaDelReembolsoPorBanco(returnId: string): string {
    return `bank-transaction:sales-return:${returnId}`;
}

/** Folio de las devoluciones hechas en la web. Cada escritorio usa `DEV-<equipo>-`. */
export const SALES_RETURN_WEB_PREFIX = 'DEV-W-';

/** Resolución del importe: efectivo (cajón), nota de crédito (saldo a favor) o transferencia (banco). */
export type ReturnResolutionPrimitive = (typeof RETURN_RESOLUTIONS)[number];
