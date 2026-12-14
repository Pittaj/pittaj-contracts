import type { DocumentoEnlazado } from '../shared/historial.js';
import { CAMPOS_DEL_HISTORIAL, diferenciasDeCampos as diferenciasDeCamposDe, type CampoCambiado, type CampoDelHistorial } from '../shared/historial.js';

// El historial es de todas las entidades y vive en `shared/historial.ts` (2026-12-14). Se
// re-exporta aquí para quien ya lo importaba de `@pittaj/contracts/product`.
export * from '../shared/historial.js';

/**
 * El carril de la ficha de producto: cifras de 30 días e historial de cambios por versión
 * (`docs/producto/plan-ficha-con-carril.md`).
 *
 * Aquí vive lo que la web, la nube y —en F2— el escritorio tienen que calcular igual: la forma de
 * las respuestas, qué campos de un producto entran al historial (con su etiqueta y su grupo) y las
 * cuentas pequeñas del carril (comparar periodos, para cuántos días alcanza).
 */

// ── Cifras ──────────────────────────────────────────────────────────────────────────────────────

/** GET /api/products/:id/cifras · lo que se movió el producto en los últimos 30 días. */
export interface CifrasDeProductoResponse {
    readonly productId: string;
    /** Fechas civiles (AAAA-MM-DD) del periodo, inclusivas. */
    readonly desde: string;
    readonly hasta: string;
    readonly vendido: {
        /** En la unidad base del producto. */
        readonly cantidad: number;
        readonly importe: number;
        /** Una entrada por día del periodo, en orden, con 0 los días sin venta. */
        readonly porDia: ReadonlyArray<{ readonly fecha: string; readonly cantidad: number }>;
        /** Los 30 días anteriores, para comparar. */
        readonly anterior: { readonly cantidad: number; readonly importe: number };
    };
    readonly existencias: ReadonlyArray<{ readonly bodegaId: string; readonly bodega: string; readonly cantidad: number }>;
    readonly existenciaTotal: number;
    /** La existencia mínima del producto (0 = sin mínima). */
    readonly existenciaMinima: number;
    readonly ultimaCompra: {
        readonly fecha: string;
        readonly cantidad: number;
        readonly costoUnitario: number;
        /** El costo unitario de la compra anterior a esta, para decir cuánto subió o bajó. */
        readonly costoAnterior: number | null;
        readonly proveedor: string | null;
        readonly documento: DocumentoEnlazado;
    } | null;
    readonly ultimaVenta: {
        readonly fecha: string;
        readonly cantidad: number;
        /** La sucursal donde se vendió. */
        readonly donde: string | null;
    } | null;
    readonly unidad: string;
}

/** Días del periodo de las cifras. */
export const DIAS_DE_CIFRAS = 30;

/**
 * Cuánto cambió un periodo contra el anterior, en por ciento (12 = «subió 12 %»). `null` cuando no
 * hay contra qué comparar (el anterior es 0): «subió ∞ %» no le dice nada a nadie.
 */
export function compararPeriodos(actual: number, anterior: number): number | null {
    if (!Number.isFinite(actual) || !Number.isFinite(anterior) || anterior <= 0) return null;
    return Math.round(((actual - anterior) / anterior) * 1000) / 10;
}

/** Venta diaria promedio del periodo. */
export function ventaDiaria(cantidadVendida: number, dias: number = DIAS_DE_CIFRAS): number {
    if (dias <= 0 || !Number.isFinite(cantidadVendida) || cantidadVendida <= 0) return 0;
    return cantidadVendida / dias;
}

/**
 * Para cuántos días alcanza la existencia al ritmo de venta. `null` si no se vende (no se agota
 * nunca al ritmo actual); 0 si ya no hay. Redondeado hacia abajo: «alcanza para 12 días» no
 * debe prometer el día 13.
 */
export function diasQueAlcanza(existencia: number, ventaPorDia: number): number | null {
    if (!(ventaPorDia > 0)) return null;
    if (!(existencia > 0)) return 0;
    return Math.floor(existencia / ventaPorDia);
}

// ── Historial del producto ──────────────────────────────────────────────────────────────────────

/** Los campos de un producto que entran al historial (ver `CAMPOS_DEL_HISTORIAL`). */
export const CAMPOS_DEL_HISTORIAL_DE_PRODUCTO: ReadonlyArray<CampoDelHistorial> = CAMPOS_DEL_HISTORIAL.product;

/** Los campos que cambiaron entre dos versiones; sin `campos`, los del producto. */
export function diferenciasDeCampos(
    antes: unknown,
    despues: unknown,
    campos: ReadonlyArray<CampoDelHistorial> = CAMPOS_DEL_HISTORIAL_DE_PRODUCTO,
): CampoCambiado[] {
    return diferenciasDeCamposDe(antes, despues, campos);
}
