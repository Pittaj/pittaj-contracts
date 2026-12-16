import type { DocumentoEnlazado } from './historial.js';

/**
 * Las cifras del carril de Cliente y Proveedor (tanda 5 de `docs/producto/plan-ficha-con-carril.md`).
 *
 * El carril enseña lo que la franja de la ficha no dice: cómo va **este mes contra el anterior**,
 * qué compra o qué le compramos, y lo que está pendiente (por pagar, por llegar). La deuda y el
 * crédito del cliente siguen en la franja: repetirlos aquí sería la misma cifra dos veces.
 *
 * Las dos plataformas leen estas respuestas de la nube, así que la forma y las cuentas pequeñas
 * (cada cuántos días) viven aquí y no en cada pantalla.
 */

/** Días del periodo de las cifras del carril (el mismo que el del producto). */
export const DIAS_DEL_PERIODO_DEL_CARRIL = 30;
/** Días de la ventana de «lo que más compra». */
export const DIAS_DE_LO_MAS_COMPRADO = 90;
/** Días de la ventana para «cada cuántos días viene». */
export const DIAS_DE_LA_FRECUENCIA = 180;

/** Lo comprado en el periodo y en el anterior, para comparar. */
export interface CompradoEnElPeriodo {
    readonly importe: number;
    /** Tickets (cliente) o compras (proveedor). */
    readonly documentos: number;
    /** Los 30 días anteriores. */
    readonly anterior: { readonly importe: number; readonly documentos: number };
}

/** Un renglón de «lo que más compra» / «lo que más le compramos». */
export interface ProductoMasComprado {
    readonly productId: string | null;
    readonly nombre: string;
    readonly cantidad: number;
    readonly importe: number;
}

/** GET /api/pos-tickets/customer-cifras/:id */
export interface CifrasDeClienteResponse {
    readonly customerId: string;
    /** Fechas civiles (AAAA-MM-DD) del periodo, inclusivas. */
    readonly desde: string;
    readonly hasta: string;
    readonly comprado: CompradoEnElPeriodo;
    /** Cada cuántos días compra, en los últimos 180; `null` con menos de dos días de compra. */
    readonly cadaCuantosDias: number | null;
    readonly ultimaCompra: {
        readonly fecha: string;
        readonly importe: number;
        /** La sucursal donde compró. */
        readonly donde: string | null;
        readonly documento: DocumentoEnlazado;
    } | null;
    /** Los 5 productos que más compró en 90 días, por importe. */
    readonly masComprados: ReadonlyArray<ProductoMasComprado>;
}

/** GET /api/purchases/supplier-cifras/:id */
export interface CifrasDeProveedorResponse {
    readonly supplierId: string;
    readonly desde: string;
    readonly hasta: string;
    readonly comprado: CompradoEnElPeriodo;
    /** Lo que le debemos (la cartera), en la moneda local. */
    readonly porPagar: { readonly total: number; readonly vencido: number; readonly documentos: number };
    /** Órdenes enviadas que todavía no se convierten del todo en compra. */
    readonly porLlegar: { readonly ordenes: number; readonly importe: number };
    /** Las 3 compras más recientes. */
    readonly ultimasCompras: ReadonlyArray<{
        readonly fecha: string;
        readonly importe: number;
        readonly documento: DocumentoEnlazado;
    }>;
    /** Los 5 productos que más le compramos en 90 días, por importe. */
    readonly masComprados: ReadonlyArray<ProductoMasComprado>;
}

/**
 * Cada cuántos días compra alguien, a partir de los días (AAAA-MM-DD) en que compró. Cuenta
 * **días distintos**, no tickets: tres tickets la misma tarde son una visita. `null` con menos de
 * dos días: con uno solo no hay ritmo que decir. Redondeado a entero: «cada 6.4 días» es ruido.
 */
export function cadaCuantosDias(dias: ReadonlyArray<string>): number | null {
    const distintos = [...new Set(dias.filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d)).map((d) => d.slice(0, 10)))].sort();
    if (distintos.length < 2) return null;
    const ms = Date.parse(`${distintos[distintos.length - 1]}T00:00:00Z`) - Date.parse(`${distintos[0]}T00:00:00Z`);
    return Math.max(1, Math.round(ms / 86_400_000 / (distintos.length - 1)));
}

// ── Cifras genéricas (tanda 6) ──────────────────────────────────────────────────────────────────
//
// Bodega, categoría, sucursal, operador, lista de precios, promoción y receta. Cada una tiene sus
// cifras, pero todas se pintan igual: etiqueta, valor, una nota y, si cabe, la comparación con el
// periodo anterior o una lista corta. Por eso la nube manda la cifra **ya nombrada** y las dos
// plataformas la pintan con la misma tarjeta: el texto vive en un solo lugar y no puede diferir.

/** Las entidades cuyo carril usa las cifras genéricas. */
export type EntidadConCifrasGenericas =
    | 'warehouse' | 'category' | 'location' | 'operator' | 'price_list' | 'promotion' | 'recipe'
    // Catálogos chicos (tanda A de `producto/tipos-de-pantalla.md`). La unidad de medida no: los
    // productos la guardan como código, no como referencia, y no hay cifra fiable que dar.
    | 'tax' | 'department' | 'expense_concept' | 'business_line' | 'payment_method' | 'document_series'
    | 'bank_account' | 'reconciliation_rule' | 'role' | 'recurring_expense'
    | 'label_template' | 'count_plan' | 'ledger_account' | 'fixed_asset';

export const ENTIDADES_CON_CIFRAS_GENERICAS: ReadonlyArray<EntidadConCifrasGenericas> = [
    'warehouse', 'category', 'location', 'operator', 'price_list', 'promotion', 'recipe',
    'tax', 'department', 'expense_concept', 'business_line', 'payment_method', 'document_series',
    'bank_account', 'reconciliation_rule', 'role', 'recurring_expense',
    'label_template', 'count_plan', 'ledger_account', 'fixed_asset',
];

/** Cómo se enseña un valor. `fecha` es ISO 8601 y se pinta como «hoy 4:30 p. m.». */
export type FormatoDeCifra = 'dinero' | 'numero' | 'porcentaje' | 'fecha' | 'texto';

/** Un renglón de la lista de una cifra («Queso · 3» → $350.00). */
export interface RenglonDeCifra {
    readonly texto: string;
    readonly valor: number | string | null;
    readonly formato: FormatoDeCifra;
}

export interface CifraDelCarril {
    /** Estable, para pruebas y para quien quiera ubicar una cifra concreta. */
    readonly clave: string;
    readonly etiqueta: string;
    /** `null` = sin dato: se pinta «—», nunca un 0 que parezca dato. */
    readonly valor: number | string | null;
    readonly formato: FormatoDeCifra;
    readonly nota?: string | null;
    /** Para «▲ 12 % contra los 30 días anteriores» (`compararPeriodos`). */
    readonly comparacion?: { readonly actual: number; readonly anterior: number } | null;
    /** En rojo: algo que pide atención (bajo la mínima, precio bajo el costo…). */
    readonly malo?: boolean;
    readonly lista?: ReadonlyArray<RenglonDeCifra>;
}

/** GET /api/<ruta de la entidad>/:id/cifras */
export interface CifrasDelCarrilResponse {
    readonly entidad: EntidadConCifrasGenericas;
    readonly entidadId: string;
    readonly desde: string;
    readonly hasta: string;
    readonly cifras: ReadonlyArray<CifraDelCarril>;
}
