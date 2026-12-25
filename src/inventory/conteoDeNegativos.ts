/**
 * @fileoverview F2.4 de paridad · de «N productos en negativo» a contarlos.
 *
 * Una existencia negativa no se bloquea (se vendió lo que había en el anaquel aunque el sistema no
 * lo supiera); se **reconcilia contando**. Esta regla dice qué entra en ese conteo. Espejo en C#:
 * `ConteoDeNegativos` (Pittaj.Application/Inventory), con los mismos casos de prueba.
 *
 * Un conteo es de **una** bodega. Si los negativos están en varias y no se eligió ninguna, no se
 * adivina: se pide elegir.
 *
 * @module Contracts/Inventory
 */

export interface RenglonDeExistencia {
    readonly productId: string;
    readonly productName: string;
    readonly productCode: string | null;
    readonly warehouseId: string;
    readonly onHand: number;
}

export type ConteoDeNegativos =
    | { readonly tipo: 'contar'; readonly bodegaId: string; readonly productos: readonly RenglonDeExistencia[] }
    | { readonly tipo: 'elegir-bodega'; readonly bodegas: number }
    | { readonly tipo: 'nada' };

export function conteoDeNegativos(
    renglones: readonly RenglonDeExistencia[],
    bodegaElegida: string | null = null,
): ConteoDeNegativos {
    const negativos = renglones.filter((r) => r.onHand < 0 && (bodegaElegida === null || r.warehouseId === bodegaElegida));
    if (negativos.length === 0) return { tipo: 'nada' };
    const bodegas = new Set(negativos.map((r) => r.warehouseId));
    if (bodegas.size > 1) return { tipo: 'elegir-bodega', bodegas: bodegas.size };
    // Un producto, una vez: el mismo renglón no se cuenta dos veces en un documento.
    const vistos = new Set<string>();
    const productos = negativos
        .filter((r) => (vistos.has(r.productId) ? false : (vistos.add(r.productId), true)))
        .sort((a, b) => a.onHand - b.onHand || a.productName.localeCompare(b.productName, 'es'));
    return { tipo: 'contar', bodegaId: negativos[0]!.warehouseId, productos };
}

/** El texto del botón: «Contar estos 3». */
export function textoDeContarNegativos(n: number): string {
    return n === 1 ? 'Contar este producto' : `Contar estos ${n}`;
}
