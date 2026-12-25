/**
 * @fileoverview V5 de plan-ventas-completa · la remisión: lo que salió (V-3).
 * @module Contracts/SalesOrder
 *
 * El pedido es un compromiso (V-2); la remisión es el hecho. Al registrarse:
 *
 * 1. **Saca la mercancía**: una salida de inventario por renglón, con id determinista
 *    `stock:delivery:{remisión}:{renglón}` — el mismo en la nube y en el escritorio, así el sync no
 *    la duplica venga de donde venga.
 * 2. **Suelta lo apartado**: el avance del pedido (que se deriva de sus remisiones, nunca se pone a
 *    mano) decide qué sigue apartado.
 * 3. **Crea la deuda si no hay factura** (V-4): se debe lo facturado o, sin factura, lo remitido.
 *    Nunca lo pedido. Al facturar (V6), la deuda pasa de la remisión a la factura; no se suma.
 *
 * Una remisión puede venir de un pedido o ir suelta (sin pedido). Cancelarla regresa la mercancía
 * (`stock:delivery-reverse:…`) y recalcula el avance; una remisión ya facturada no se cancela: se
 * devuelve (V7).
 */

/** Prefijo del folio sin serie configurada (ADR-018). */
export const DELIVERY_PREFIX = 'REM-';

/** `7` → `'REM-00007'`. */
export function folioDeRemision(secuencia: number): string {
    return `${DELIVERY_PREFIX}${String(secuencia).padStart(5, '0')}`;
}

export const SALES_DELIVERY_STATUSES = ['ACTIVE', 'CANCELLED'] as const;
export type SalesDeliveryStatus = (typeof SALES_DELIVERY_STATUSES)[number];

/** Un renglón de la remisión: lo que salió de un renglón del pedido (o de nada, si va suelta). */
export interface SalesDeliveryLinePrimitives {
    readonly id: string;
    /** El renglón del pedido que surte; null en una remisión suelta. */
    readonly orderLineId: string | null;
    readonly productId: string;
    readonly productName: string;
    readonly productCode: string | null;
    readonly quantity: number;
    /** El precio del pedido (o el capturado, si va suelta): con él se calcula la deuda. */
    readonly unitPriceAmount: number;
    readonly discountPercent: number;
    /** Fracción (0.16), como en el renglón del pedido. */
    readonly taxPercent: number;
    readonly taxIncluded: boolean;
    readonly subtotalAmount: number;
    readonly discountAmount: number;
    readonly taxAmount: number;
    readonly totalAmount: number;
}

export interface SalesDeliveryPrimitives {
    readonly id: string;
    readonly deliveryNumber: string;
    readonly status: SalesDeliveryStatus;
    /** El pedido que surte; null si va suelta. */
    readonly salesOrderId: string | null;
    readonly orderNumber: string | null;
    readonly customerId: string;
    readonly locationId: string;
    readonly warehouseId: string;
    /** Cuándo salió (ISO). */
    readonly deliveredAt: string;
    /** Quién la recibió (nombre de quien firma). */
    readonly receivedBy: string | null;
    readonly notes: string | null;
    readonly lines: readonly SalesDeliveryLinePrimitives[];
    readonly subtotalAmount: number;
    readonly discountAmount: number;
    readonly taxAmount: number;
    readonly totalAmount: number;
    readonly currency: string;
    /** La factura (venta sin caja) que la ampara (V6). Con factura, la deuda es de la factura. */
    readonly directSaleId: string | null;
    /**
     * V7 · Lo ya devuelto de cada renglón (`lineId → cantidad`). Solo lo trae `GET /:id`; las listas no.
     */
    readonly devuelto?: Readonly<Record<string, number>>;
    readonly cancellationReason: string | null;
    readonly cancelledAt: string | null;
    readonly userId: string;
    readonly version: number;
    readonly createdAt: string;
    readonly updatedAt: string;
}

/** Semilla de la salida de inventario de un renglón (para `deterministicUuidV4` / `IdDeterminista`). */
export function semillaDeSalidaDeRemision(deliveryId: string, lineId: string): string {
    return `stock:delivery:${deliveryId}:${lineId}`;
}

/** Semilla del regreso al cancelar la remisión. */
export function semillaDeRegresoDeRemision(deliveryId: string, lineId: string): string {
    return `stock:delivery-reverse:${deliveryId}:${lineId}`;
}

/** V-4 · Lo que el cliente debe por esta remisión: su total si sigue viva y nadie la facturó. */
export function deudaDeRemision(r: Pick<SalesDeliveryPrimitives, 'status' | 'directSaleId' | 'totalAmount'>): number {
    return r.status === 'ACTIVE' && !r.directSaleId ? r.totalAmount : 0;
}

/** Cómo va un renglón del pedido. */
export interface AvanceDeRenglon {
    readonly orderLineId: string;
    readonly pedido: number;
    readonly surtido: number;
    readonly pendiente: number;
}

export interface AvanceDelPedido {
    readonly renglones: readonly AvanceDeRenglon[];
    /** NADA → Pedido; PARCIAL → Surtido parcial; TODO → Surtido (lo aplica `registrarAvance`). */
    readonly surtido: 'NADA' | 'PARCIAL' | 'TODO';
}

const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

/**
 * El avance del pedido, derivado de sus remisiones vivas (V-3). La MISMA regla en la nube y en el
 * escritorio (`AvanceDelPedido.De` en C#): sumar lo surtido por renglón y comparar con lo pedido.
 * Un renglón surtido de más cuenta como surtido completo (pendiente 0), no negativo.
 */
export function avanceDelPedido(
    lineas: readonly { readonly id: string; readonly quantity: number }[],
    remisiones: readonly { readonly status: string; readonly lines: readonly { readonly orderLineId: string | null; readonly quantity: number }[] }[],
): AvanceDelPedido {
    const surtidoPor = new Map<string, number>();
    for (const r of remisiones) {
        if (r.status !== 'ACTIVE') continue;
        for (const l of r.lines) {
            if (!l.orderLineId) continue;
            surtidoPor.set(l.orderLineId, (surtidoPor.get(l.orderLineId) ?? 0) + l.quantity);
        }
    }
    const renglones = lineas.map((l) => {
        const surtido = r4(surtidoPor.get(l.id) ?? 0);
        return { orderLineId: l.id, pedido: l.quantity, surtido, pendiente: Math.max(0, r4(l.quantity - surtido)) };
    });
    const algo = renglones.some((r) => r.surtido > 0);
    const todo = renglones.length > 0 && renglones.every((r) => r.pendiente === 0);
    return { renglones, surtido: todo ? 'TODO' : algo ? 'PARCIAL' : 'NADA' };
}

/**
 * Los importes de un renglón de remisión: la MISMA aritmética que `SaleLineBase` (el renglón del
 * pedido) y que `SalesOrderLine` del escritorio. La tasa admite fracción (0.16) o porcentaje (16).
 * Con impuesto incluido, el total es bruto − descuento y la base sale por residuo.
 */
export function importesDeRenglonDeRemision(l: {
    readonly quantity: number;
    readonly unitPriceAmount: number;
    readonly discountPercent: number;
    readonly taxPercent: number;
    readonly taxIncluded: boolean;
}): { subtotalAmount: number; discountAmount: number; taxAmount: number; totalAmount: number } {
    const r2 = (n: number) => Math.round(n * 100) / 100;
    const tasa = l.taxPercent > 1 ? l.taxPercent / 100 : l.taxPercent;
    const bruto = r2(l.unitPriceAmount * l.quantity);
    const descuento = r2((bruto * l.discountPercent) / 100);
    if (l.taxIncluded && tasa > 0) {
        const total = r2(bruto - descuento);
        const base = r2(total / (1 + tasa));
        return { subtotalAmount: r2(base + descuento), discountAmount: descuento, taxAmount: r2(total - base), totalAmount: total };
    }
    const base = r2(bruto - descuento);
    const impuesto = r2(base * tasa);
    return { subtotalAmount: bruto, discountAmount: descuento, taxAmount: impuesto, totalAmount: r2(base + impuesto) };
}
