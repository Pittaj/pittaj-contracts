/**
 * El carril de la ficha de producto: cifras de 30 días e historial de cambios por versión
 * (`docs/producto/plan-ficha-con-carril.md`, F0 · piloto en Productos web).
 *
 * Aquí vive lo que la web, la nube y —en F2— el escritorio tienen que calcular igual: la forma de
 * las respuestas, qué campos de un producto entran al historial (con su etiqueta y su grupo) y las
 * cuentas pequeñas del carril (comparar periodos, para cuántos días alcanza).
 */

// ── Cifras ──────────────────────────────────────────────────────────────────────────────────────

/** Un documento al que una cifra o un cambio enlaza. */
export interface DocumentoEnlazado {
    /** `purchase` (compra), `reception` (recepción), `ticket` (venta), `merge` (fusión)… */
    readonly tipo: string;
    readonly id: string;
    /** El folio que se enseña («REC-0041»), si lo tiene. */
    readonly folio: string | null;
}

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

// ── Historial ───────────────────────────────────────────────────────────────────────────────────

/** El filtro del historial: Precios, Inventario o Datos. */
export type GrupoDeCampo = 'precio' | 'inventario' | 'datos';

/** Cómo se enseña un valor del historial. */
export type FormatoDeCampo = 'texto' | 'dinero' | 'numero' | 'porcentaje' | 'si-no' | 'referencia' | 'opcion';

export interface CampoDelHistorial {
    /** Ruta en el producto, con puntos (`price.salePrice`). */
    readonly ruta: string;
    readonly etiqueta: string;
    readonly grupo: GrupoDeCampo;
    readonly formato: FormatoDeCampo;
}

/**
 * Los campos de un producto que entran al historial. Lo que no está aquí no se registra: las
 * existencias las mueve cada venta y ahogarían lo importante (para eso está Movimientos), y los
 * metadatos (`updatedAt`, `version`) no son un cambio de nadie.
 */
export const CAMPOS_DEL_HISTORIAL_DE_PRODUCTO: ReadonlyArray<CampoDelHistorial> = [
    { ruta: 'name', etiqueta: 'Nombre', grupo: 'datos', formato: 'texto' },
    { ruta: 'sku', etiqueta: 'SKU', grupo: 'datos', formato: 'texto' },
    { ruta: 'barcode', etiqueta: 'Código de barras', grupo: 'datos', formato: 'texto' },
    { ruta: 'status', etiqueta: 'Estado', grupo: 'datos', formato: 'opcion' },
    { ruta: 'type', etiqueta: 'Tipo', grupo: 'datos', formato: 'opcion' },
    { ruta: 'categoryId', etiqueta: 'Categoría', grupo: 'datos', formato: 'referencia' },
    { ruta: 'businessLineId', etiqueta: 'Línea de negocio', grupo: 'datos', formato: 'referencia' },
    { ruta: 'shortDescription', etiqueta: 'Descripción corta', grupo: 'datos', formato: 'texto' },
    { ruta: 'description', etiqueta: 'Descripción', grupo: 'datos', formato: 'texto' },
    { ruta: 'canBeSold', etiqueta: 'Se puede vender', grupo: 'datos', formato: 'si-no' },
    { ruta: 'canBePurchased', etiqueta: 'Se puede comprar', grupo: 'datos', formato: 'si-no' },
    { ruta: 'weight', etiqueta: 'Peso', grupo: 'datos', formato: 'numero' },
    { ruta: 'taxInfo.taxId', etiqueta: 'Impuesto', grupo: 'datos', formato: 'referencia' },
    { ruta: 'taxInfo.iepsTaxId', etiqueta: 'IEPS', grupo: 'datos', formato: 'referencia' },
    { ruta: 'price.salePrice', etiqueta: 'Precio de venta', grupo: 'precio', formato: 'dinero' },
    { ruta: 'price.costPrice', etiqueta: 'Costo', grupo: 'precio', formato: 'dinero' },
    { ruta: 'price.wholesalePrice', etiqueta: 'Mayoreo', grupo: 'precio', formato: 'dinero' },
    { ruta: 'price.minSalePrice', etiqueta: 'Precio mínimo', grupo: 'precio', formato: 'dinero' },
    { ruta: 'price.currency', etiqueta: 'Moneda', grupo: 'precio', formato: 'texto' },
    { ruta: 'markupPercent', etiqueta: 'Recargo sobre el costo', grupo: 'precio', formato: 'porcentaje' },
    { ruta: 'inventoryConfig.trackInventory', etiqueta: 'Controla stock', grupo: 'inventario', formato: 'si-no' },
    { ruta: 'inventoryConfig.unitOfMeasure', etiqueta: 'Unidad de medida', grupo: 'inventario', formato: 'opcion' },
    { ruta: 'inventoryConfig.minStock', etiqueta: 'Existencia mínima', grupo: 'inventario', formato: 'numero' },
    { ruta: 'inventoryConfig.maxStock', etiqueta: 'Existencia máxima', grupo: 'inventario', formato: 'numero' },
    { ruta: 'inventoryConfig.reorderPoint', etiqueta: 'Punto de reorden', grupo: 'inventario', formato: 'numero' },
    { ruta: 'inventoryConfig.valuationMethod', etiqueta: 'Método de valuación', grupo: 'inventario', formato: 'opcion' },
    { ruta: 'inventoryConfig.tracking', etiqueta: 'Rastreo', grupo: 'inventario', formato: 'opcion' },
];

/** Un valor del historial: siempre primitivo, para que se guarde y se compare igual en todas partes. */
export type ValorDelHistorial = string | number | boolean | null;

/** Un campo que cambió en una versión. */
export interface CampoCambiado {
    readonly ruta: string;
    readonly etiqueta: string;
    readonly grupo: GrupoDeCampo;
    readonly formato: FormatoDeCampo;
    readonly antes: ValorDelHistorial;
    readonly despues: ValorDelHistorial;
    /**
     * Para `referencia`: el nombre de lo referido (la categoría «Abarrotes», no su id). Lo pone la
     * nube al leer; si lo referido ya no existe, queda `null` y se enseña el id.
     */
    readonly antesTexto?: string | null;
    readonly despuesTexto?: string | null;
}

function leerRuta(objeto: unknown, ruta: string): unknown {
    let actual: unknown = objeto;
    for (const parte of ruta.split('.')) {
        if (actual === null || actual === undefined || typeof actual !== 'object') return undefined;
        actual = (actual as Record<string, unknown>)[parte];
    }
    return actual;
}

/** Lleva un valor a la forma en que se guarda: vacío y ausente son lo mismo (`null`). */
export function normalizarValor(valor: unknown, formato: FormatoDeCampo): ValorDelHistorial {
    if (valor === undefined || valor === null) return null;
    if (formato === 'si-no') return Boolean(valor);
    if (formato === 'dinero' || formato === 'numero' || formato === 'porcentaje') {
        const n = typeof valor === 'number' ? valor : Number(valor);
        return Number.isFinite(n) ? Math.round(n * 1e6) / 1e6 : null;
    }
    const texto = typeof valor === 'string' ? valor.trim() : String(valor);
    return texto === '' ? null : texto;
}

/**
 * Los campos que cambiaron entre dos versiones de un producto, en el orden de `campos`. Si no
 * cambió nada que importe, la lista sale vacía y no se registra versión en el historial.
 */
export function diferenciasDeCampos(
    antes: unknown,
    despues: unknown,
    campos: ReadonlyArray<CampoDelHistorial> = CAMPOS_DEL_HISTORIAL_DE_PRODUCTO,
): CampoCambiado[] {
    const cambios: CampoCambiado[] = [];
    for (const c of campos) {
        const a = normalizarValor(leerRuta(antes, c.ruta), c.formato);
        const d = normalizarValor(leerRuta(despues, c.ruta), c.formato);
        if (a === d) continue;
        cambios.push({ ruta: c.ruta, etiqueta: c.etiqueta, grupo: c.grupo, formato: c.formato, antes: a, despues: d });
    }
    return cambios;
}

/** Los grupos que toca una versión (para filtrar el historial). */
export function gruposDelCambio(campos: ReadonlyArray<Pick<CampoCambiado, 'grupo'>>): GrupoDeCampo[] {
    return [...new Set(campos.map((c) => c.grupo))];
}

/** Qué pasó en una versión. */
export type MotivoDelCambio = 'alta' | 'edicion' | 'fusion' | 'compra' | 'sistema';

/** De dónde vino un cambio. */
export interface OrigenDelCambio {
    /** `web` (la nube), `escritorio` (una caja, por el sync) o `sistema` (lo hizo Pittaj solo). */
    readonly tipo: 'web' | 'escritorio' | 'sistema';
    /** El id del equipo, si vino de una caja. */
    readonly dispositivo: string | null;
    /** El nombre del equipo para enseñarlo («Caja 2»), si se conoce. */
    readonly dispositivoNombre?: string | null;
}

/** Una versión del historial (un «commit»). */
export interface CambioDeEntidad {
    readonly id: string;
    /** `product` por ahora; el historial es genérico para que lo hereden clientes y proveedores. */
    readonly entidad: string;
    readonly entidadId: string;
    /** La versión del producto que dejó este cambio, si se sabe. */
    readonly version: number | null;
    readonly motivo: MotivoDelCambio;
    readonly campos: ReadonlyArray<CampoCambiado>;
    readonly quien: { readonly id: string | null; readonly nombre: string | null };
    readonly origen: OrigenDelCambio;
    readonly documento: DocumentoEnlazado | null;
    /** Cuándo pasó (en la caja, si vino de una). */
    readonly ocurrioEn: string;
    /** Cuándo lo supo la nube. Distinto de `ocurrioEn` = se hizo sin internet (la «rama»). */
    readonly recibidoEn: string;
}

/** GET /api/products/:id/historial */
export interface HistorialDeEntidadResponse {
    readonly cambios: ReadonlyArray<CambioDeEntidad>;
    /**
     * Desde cuándo se guardan cambios en este negocio. Lo anterior no existe y la pantalla lo dice
     * en una línea, en vez de fingir que el producto nunca cambió.
     */
    readonly registroDesde: string | null;
    /** Hay más versiones que las que vinieron (se piden con `antesDe`). */
    readonly hayMas: boolean;
}

/** Cuánto tiempo puede separar `ocurrioEn` de `recibidoEn` sin que se dibuje como rama. */
export const MARGEN_DE_RAMA_MS = 2 * 60 * 1000;

/** Si una versión se hizo sin internet: la nube la conoció bastante después de que pasó. */
export function esRama(cambio: Pick<CambioDeEntidad, 'ocurrioEn' | 'recibidoEn'>): boolean {
    const o = Date.parse(cambio.ocurrioEn);
    const r = Date.parse(cambio.recibidoEn);
    return Number.isFinite(o) && Number.isFinite(r) && r - o > MARGEN_DE_RAMA_MS;
}
