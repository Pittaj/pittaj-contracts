/**
 * @fileoverview V8 de plan-ventas-completa · Los dos reportes de lo que está en camino.
 *
 * - **Remitido sin facturar**: lo que salió con remisión y todavía no tiene factura, por cliente. Es
 *   deuda (V-4): sale del total de cada remisión viva sin factura, menos lo devuelto a su cuenta (V7).
 * - **Pedidos por surtir**: los pedidos confirmados o surtidos a medias, con lo que falta y su importe.
 *   Lo que falta sale de `avanceDelPedido` (de sus remisiones vivas), no de un número guardado (§4).
 *
 * La regla vive aquí para que la nube y el escritorio (`ReportesDePedidos.cs`) den lo mismo.
 */

/** Los días por omisión; la cuenta los cambia en `sales.deliveries.staleAfterDays` (tanda B). */
export const DIAS_DE_RETRASO_DE_REMISION = 30;

export interface RemisionParaReporte {
    readonly customerId: string;
    readonly deliveredAt: string;
    readonly totalAmount: number;
    /** Lo devuelto a la cuenta del cliente contra esta remisión. */
    readonly devuelto: number;
}

export interface FilaDeRemitidoSinFacturar {
    readonly customerId: string;
    readonly cliente: string;
    readonly remisiones: number;
    readonly importe: number;
    /** La salida más vieja (ISO) y cuántos días lleva sin facturar. */
    readonly masVieja: string;
    readonly dias: number;
}

export interface RemitidoSinFacturar {
    readonly filas: readonly FilaDeRemitidoSinFacturar[];
    readonly remisiones: number;
    readonly importe: number;
    /** Remisiones con más de `diasDeVieja` días sin factura. */
    readonly viejas: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const r4 = (n: number) => Math.round(n * 10000) / 10000;
const DIA = 86_400_000;

/** Por cliente, de la que más debe a la que menos. */
export function armarRemitidoSinFacturar(
    remisiones: readonly RemisionParaReporte[],
    nombreDe: (customerId: string) => string,
    ahora: Date = new Date(),
    diasDeVieja: number = DIAS_DE_RETRASO_DE_REMISION,
): RemitidoSinFacturar {
    const por = new Map<string, { remisiones: number; importe: number; masVieja: string }>();
    let viejas = 0;
    for (const r of remisiones) {
        const importe = Math.max(0, r2(r.totalAmount - r.devuelto));
        const f = por.get(r.customerId) ?? { remisiones: 0, importe: 0, masVieja: r.deliveredAt };
        f.remisiones += 1;
        f.importe = r2(f.importe + importe);
        if (r.deliveredAt < f.masVieja) f.masVieja = r.deliveredAt;
        por.set(r.customerId, f);
        if ((ahora.getTime() - new Date(r.deliveredAt).getTime()) / DIA > diasDeVieja) viejas += 1;
    }
    const filas = [...por.entries()]
        .map(([customerId, f]) => ({
            customerId,
            cliente: nombreDe(customerId),
            remisiones: f.remisiones,
            importe: f.importe,
            masVieja: f.masVieja,
            dias: Math.max(0, Math.floor((ahora.getTime() - new Date(f.masVieja).getTime()) / DIA)),
        }))
        .sort((a, b) => b.importe - a.importe || a.cliente.localeCompare(b.cliente, 'es'));
    return {
        filas,
        remisiones: remisiones.length,
        importe: r2(filas.reduce((s, f) => s + f.importe, 0)),
        viejas,
    };
}

export interface PedidoParaReporte {
    readonly id: string;
    readonly orderNumber: string;
    readonly customerId: string;
    readonly orderDate: string;
    readonly lines: readonly { readonly id: string; readonly quantity: number; readonly totalAmount: number }[];
}

export interface FilaDePedidoPorSurtir {
    readonly id: string;
    readonly folio: string;
    readonly cliente: string;
    readonly fecha: string;
    /** Qué parte de las piezas ya salió, de 0 a 100. */
    readonly avance: number;
    /** El importe de lo que falta, al precio del pedido. */
    readonly pendiente: number;
    readonly total: number;
}

export interface PedidosPorSurtir {
    readonly filas: readonly FilaDePedidoPorSurtir[];
    readonly pedidos: number;
    readonly pendiente: number;
}

/** Del más viejo al más nuevo: el que lleva más tiempo esperando va primero. */
export function armarPedidosPorSurtir(
    pedidos: readonly PedidoParaReporte[],
    surtidoDe: (orderLineId: string) => number,
    nombreDe: (customerId: string) => string,
): PedidosPorSurtir {
    const filas = pedidos
        .map((p) => {
            let piezas = 0;
            let salieron = 0;
            let pendiente = 0;
            let total = 0;
            for (const l of p.lines) {
                const surtido = Math.min(l.quantity, r4(surtidoDe(l.id)));
                piezas += l.quantity;
                salieron += surtido;
                total += l.totalAmount;
                if (l.quantity > 0) pendiente += (l.totalAmount / l.quantity) * (l.quantity - surtido);
            }
            return {
                id: p.id,
                folio: p.orderNumber,
                cliente: nombreDe(p.customerId),
                fecha: p.orderDate,
                avance: piezas > 0 ? Math.round((salieron / piezas) * 100) : 0,
                pendiente: r2(pendiente),
                total: r2(total),
            };
        })
        .filter((f) => f.pendiente > 0.005)
        .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.folio.localeCompare(b.folio));
    return { filas, pedidos: filas.length, pendiente: r2(filas.reduce((s, f) => s + f.pendiente, 0)) };
}
