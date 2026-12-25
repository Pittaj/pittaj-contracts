/**
 * V6 de plan-ventas-completa · Antigüedad de saldos de Ventas (`GET /api/customer-payments/aging?al=`).
 *
 * Por cliente y por tramo, a una fecha. Es la misma verdad que Cuentas por cobrar (lo fiado menos
 * lo cobrado; remisiones sin factura incluidas) y los mismos cortes que su encabezado: los días se
 * cuentan desde que se emitió el documento.
 */
export interface AntiguedadDeClienteResponse {
    readonly customerId: string;
    readonly customerName: string | null;
    readonly porVencer: number;
    readonly d1a30: number;
    readonly d31a60: number;
    readonly d61a90: number;
    readonly mas90: number;
    readonly total: number;
    readonly documentos: number;
    /** S1 · Lo que tiene a favor (no entra en los tramos: no es deuda). */
    readonly aFavor?: number;
    /** S1 · `total − aFavor`: lo que de verdad debe. */
    readonly neto?: number;
}

export interface GetAntiguedadDeClientesResponse {
    /** La fecha pedida; `null` = hoy. */
    readonly al: string | null;
    readonly items: readonly AntiguedadDeClienteResponse[];
}
