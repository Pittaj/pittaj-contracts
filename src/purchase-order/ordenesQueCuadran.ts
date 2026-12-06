/**
 * @fileoverview plan-orden-de-compra-aparte C1d · Qué orden abierta cuadra con un CFDI recién llegado.
 * @module Contracts/PurchaseOrder
 *
 * «Llegó un CFDI» (OC-4): si el proveedor tiene órdenes abiertas que piden los productos del
 * comprobante, el buzón propone «Crear la compra de esta orden» en vez de una compra suelta. La
 * propuesta se arma por producto —no por cantidad: el CFDI factura en su unidad y la orden pide en la
 * suya—, y cada concepto se asigna al renglón de la orden que todavía tiene pendiente.
 *
 * Espejo en C#: `Pittaj.Domain/Purchasing/OrdenesQueCuadran.cs` (C4).
 */

export interface ConceptoParaOrden {
    /** El producto con el que emparejó el concepto; sin producto no cuadra con nada. */
    readonly productId: string | null;
}

export interface OrdenAbiertaParaCuadrar {
    readonly id: string;
    readonly orderNumber: string;
    /** Civil, `AAAA-MM-DD`. Desempata: la que debía llegar antes, primero. */
    readonly expectedDate: string | null;
    readonly renglones: readonly { readonly id: string; readonly productId: string | null; readonly pendiente: number }[];
}

export interface OrdenQueCuadra {
    readonly purchaseOrderId: string;
    readonly orderNumber: string;
    /** Cuántos conceptos del CFDI encontraron renglón pendiente en la orden. */
    readonly conceptosQueCuadran: number;
    /** El concepto (por su posición en el CFDI) y el renglón de la orden al que se asigna. */
    readonly asignacion: readonly { readonly concepto: number; readonly purchaseOrderLineId: string }[];
}

/** Las órdenes que cuadran, la que más conceptos cubre primero. Las que no cubren ninguno, fuera. */
export function ordenesQueCuadran(
    conceptos: readonly ConceptoParaOrden[],
    ordenes: readonly OrdenAbiertaParaCuadrar[]
): OrdenQueCuadra[] {
    const resultado: (OrdenQueCuadra & { readonly expectedDate: string | null })[] = [];
    for (const o of ordenes) {
        const usados = new Set<string>();
        const asignacion: { concepto: number; purchaseOrderLineId: string }[] = [];
        conceptos.forEach((c, i) => {
            if (!c.productId) return;
            const r = o.renglones.find((x) => x.productId === c.productId && x.pendiente > 0 && !usados.has(x.id));
            if (!r) return;
            usados.add(r.id);
            asignacion.push({ concepto: i, purchaseOrderLineId: r.id });
        });
        if (asignacion.length > 0) {
            resultado.push({ purchaseOrderId: o.id, orderNumber: o.orderNumber, conceptosQueCuadran: asignacion.length, asignacion, expectedDate: o.expectedDate });
        }
    }
    return resultado
        .sort(
            (a, b) =>
                b.conceptosQueCuadran - a.conceptosQueCuadran ||
                (a.expectedDate ?? '9999-12-31').localeCompare(b.expectedDate ?? '9999-12-31') ||
                a.orderNumber.localeCompare(b.orderNumber)
        )
        .map(({ expectedDate: _omitida, ...o }) => o);
}
