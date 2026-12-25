/**
 * @fileoverview V2 de plan-ventas-completa · el pedido de cliente en cinco estados (V-6).
 * @module Contracts/SalesOrder
 *
 * La cotización y el pedido son el MISMO documento (V-1): se cotiza con folio `COT-…` y, al
 * aceptarse, toma su folio de pedido `PED-…` y guarda el de la cotización. El pedido es un
 * compromiso, no un hecho (V-2): aparta mercancía y recibe anticipos, pero **no es deuda, no mueve
 * inventario y no hace póliza**. Lo que salió lo dicen las remisiones (V5), y de ellas se deriva el
 * avance: Surtido parcial y Surtido no se ponen a mano.
 *
 * Esto sustituye a los diez estados de paquetería (`DRAFT`, `PREPARING`, `READY`, `SHIPPED`,
 * `DELIVERED`, `COMPLETED`, `RETURNED`) y al sello `receivableFrom` con su ajuste
 * `ventas.pedido-genera-deuda`, que se retiraron.
 */

export const SALES_ORDER_STATUSES = [
    /** Cotización: se le mandó al cliente; se edita libremente. */
    'QUOTED',
    /** Pedido: el cliente aceptó. Aparta mercancía y recibe anticipos. */
    'CONFIRMED',
    /** Surtido parcial: salió algo en una remisión (lo pone el avance, no una persona). */
    'PARTIALLY_FULFILLED',
    /** Surtido: salió todo. */
    'FULFILLED',
    /** Cerrado: no se surte más; lo que faltaba se suelta. */
    'CLOSED',
    /** Cancelado: antes de que saliera nada. */
    'CANCELLED',
] as const;

export type SalesOrderStatus = (typeof SALES_ORDER_STATUSES)[number];

/** Lo que dice cada estado en pantalla, igual en la web y en el escritorio. */
export const ETIQUETA_DEL_ESTADO_DEL_PEDIDO: Record<SalesOrderStatus, string> = {
    QUOTED: 'Cotización',
    CONFIRMED: 'Pedido',
    PARTIALLY_FULFILLED: 'Surtido parcial',
    FULFILLED: 'Surtido',
    CLOSED: 'Cerrado',
    CANCELLED: 'Cancelado',
};

/**
 * A dónde se puede ir desde cada estado POR UNA ACCIÓN de alguien. Surtido parcial y Surtido no
 * aparecen como destino porque los pone el avance de las remisiones, no un botón.
 */
export const TRANSICIONES_DEL_PEDIDO: Record<SalesOrderStatus, readonly SalesOrderStatus[]> = {
    QUOTED: ['CONFIRMED', 'CANCELLED'],
    CONFIRMED: ['CLOSED', 'CANCELLED'],
    PARTIALLY_FULFILLED: ['CLOSED'],
    FULFILLED: ['CLOSED'],
    CLOSED: [],
    CANCELLED: [],
};

/** Se editan renglones, cliente y condiciones mientras no haya salido nada. */
export function pedidoEditable(status: string): boolean {
    return status === 'QUOTED' || status === 'CONFIRMED';
}

/** El pedido sigue «vivo»: aparta mercancía y espera surtirse. */
export function pedidoAbierto(status: string): boolean {
    return status === 'CONFIRMED' || status === 'PARTIALLY_FULFILLED';
}

/** Prefijos del folio cuando no hay una serie configurada (ADR-018). */
export const QUOTE_PREFIX = 'COT-';
export const ORDER_PREFIX = 'PED-';
export const SALES_ORDER_FOLIO_PADDING = 5;

/** `7` → `'COT-00007'`. */
export function folioDeCotizacion(secuencia: number): string {
    return `${QUOTE_PREFIX}${String(secuencia).padStart(SALES_ORDER_FOLIO_PADDING, '0')}`;
}

/** `7` → `'PED-00007'`. */
export function folioDePedido(secuencia: number): string {
    return `${ORDER_PREFIX}${String(secuencia).padStart(SALES_ORDER_FOLIO_PADDING, '0')}`;
}

/** Días de vigencia de una cotización si no se dice otra cosa. */
export const VIGENCIA_DE_COTIZACION_DIAS = 15;

/** `validUntil` por omisión: hoy más la vigencia, como fecha `AAAA-MM-DD`. */
export function vigenciaPorOmision(hoy: Date = new Date(), dias = VIGENCIA_DE_COTIZACION_DIAS): string {
    const d = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate() + dias));
    return d.toISOString().slice(0, 10);
}

/** Una cotización vencida se puede aceptar igual (el precio lo decide quien vende), pero se avisa. */
export function cotizacionVencida(status: string, validUntil: string | null | undefined, hoy: string): boolean {
    return status === 'QUOTED' && !!validUntil && validUntil < hoy;
}
