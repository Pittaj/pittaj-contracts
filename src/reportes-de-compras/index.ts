/**
 * @fileoverview Los tres reportes de Compras: por periodo, por proveedor y por producto (paridad P3).
 * @module Contracts/ReportesDeCompras
 *
 * El escritorio los tenía desde antes (`Pittaj.Application/Reports/Queries/PurchaseReportQueries.cs`).
 * La nube junta los grupos con SQL y aquí se arma lo demás con las MISMAS reglas:
 *
 * - **Lo comprado** son las compras ACTIVAS (recibidas). Su día es el de la recepción; si no hay,
 *   el de la factura; si tampoco, el de captura.
 * - **El periodo anterior** y **la variación** son los de Ventas (`periodoAnterior`,
 *   `variacionPorcentual`): un mes entero contra el mes anterior entero; sin compras antes, sin
 *   porcentaje.
 * - **Por proveedor** agrupa por el id del proveedor: el nombre y el RFC son los de su compra más
 *   reciente (un proveedor renombrado no se parte en dos).
 * - **Por producto** cuenta en la unidad BASE (2 bultos de 25 kg y 10 kg sueltos son 60 kg) y el
 *   costo es sin impuesto. Los renglones sin producto (texto libre) van aparte, por su descripción.
 */

import { periodoAnterior, variacionPorcentual, type Dia } from '../reportes-de-ventas/index.js';

const dinero = (n: number) => Math.round(n * 100) / 100;
const unDecimal = (n: number) => Math.round(n * 10) / 10;

// ─── Por periodo ────────────────────────────────────────────────────────────────────────────

export interface TotalesDeComprasCrudos {
    readonly compras: number;
    readonly subtotal: number;
    readonly descuento: number;
    readonly impuesto: number;
    readonly total: number;
}

export interface TotalesDeCompras extends TotalesDeComprasCrudos {
    readonly promedio: number;
}

/** Cómo se llama cada naturaleza de compra en el reporte. Un tipo nuevo sale con su clave, a la vista. */
export function nombreDeLaNaturaleza(kind: string): string {
    switch (kind) {
        case 'EXPENSE':
            return 'Gasto';
        case 'FIXED_ASSET':
            return 'Activo fijo';
        case 'INVENTORY':
            return 'Inventario';
        default:
            return kind;
    }
}

export interface ComprasPorPeriodoCrudo {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly actual: TotalesDeComprasCrudos;
    readonly anterior: TotalesDeComprasCrudos;
    readonly porDia: readonly { dia: Dia; compras: number; total: number }[];
    readonly porNaturaleza: readonly { kind: string; compras: number; total: number }[];
}

export interface ComprasPorPeriodo {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly anteriorDesde: Dia;
    readonly anteriorHasta: Dia;
    readonly actual: TotalesDeCompras;
    readonly anterior: TotalesDeCompras;
    readonly variacion: number | null;
    readonly porDia: readonly { dia: Dia; compras: number; total: number }[];
    /** `AAAA-MM`; útil cuando el periodo cruza meses. */
    readonly porMes: readonly { mes: string; compras: number; total: number }[];
    readonly porNaturaleza: readonly { naturaleza: string; compras: number; total: number }[];
}

const totales = (t: TotalesDeComprasCrudos): TotalesDeCompras => ({
    compras: t.compras,
    subtotal: dinero(t.subtotal),
    descuento: dinero(t.descuento),
    impuesto: dinero(t.impuesto),
    total: dinero(t.total),
    promedio: t.compras > 0 ? dinero(t.total / t.compras) : 0,
});

/** Espejo de `GetPurchasesByPeriodHandler` del escritorio. */
export function armarComprasPorPeriodo(c: ComprasPorPeriodoCrudo): ComprasPorPeriodo {
    const previo = periodoAnterior(c.desde, c.hasta);
    const actual = totales(c.actual);
    const anterior = totales(c.anterior);
    const porDia = [...c.porDia].sort((a, b) => a.dia.localeCompare(b.dia));
    const meses = new Map<string, { compras: number; total: number }>();
    for (const d of porDia) {
        const m = meses.get(d.dia.slice(0, 7)) ?? { compras: 0, total: 0 };
        meses.set(d.dia.slice(0, 7), { compras: m.compras + d.compras, total: m.total + d.total });
    }
    // Dos naturalezas desconocidas con la misma clave se suman, como el GroupBy del escritorio.
    const naturalezas = new Map<string, { compras: number; total: number }>();
    for (const k of c.porNaturaleza) {
        const nombre = nombreDeLaNaturaleza(k.kind);
        const n = naturalezas.get(nombre) ?? { compras: 0, total: 0 };
        naturalezas.set(nombre, { compras: n.compras + k.compras, total: n.total + k.total });
    }
    return {
        desde: c.desde,
        hasta: c.hasta,
        anteriorDesde: previo.desde,
        anteriorHasta: previo.hasta,
        actual,
        anterior,
        variacion: variacionPorcentual(actual.total, anterior.total),
        porDia: porDia.map((d) => ({ ...d, total: dinero(d.total) })),
        porMes: [...meses].map(([mes, v]) => ({ mes, compras: v.compras, total: dinero(v.total) })),
        porNaturaleza: [...naturalezas]
            .map(([naturaleza, v]) => ({ naturaleza, compras: v.compras, total: dinero(v.total) }))
            .sort((a, b) => b.total - a.total),
    };
}

// ─── Por proveedor ──────────────────────────────────────────────────────────────────────────

export interface ComprasPorProveedorCrudo {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly filas: readonly {
        proveedorId: string;
        /** Nombre y RFC de la compra más reciente del periodo. */
        nombre: string;
        rfc: string | null;
        compras: number;
        total: number;
        /** Día de la compra más reciente. */
        ultima: Dia;
    }[];
}

export interface FilaDeProveedor {
    readonly proveedorId: string;
    readonly proveedor: string;
    readonly rfc: string;
    readonly compras: number;
    readonly total: number;
    readonly promedio: number;
    /** Porcentaje de lo comprado en el periodo, a un decimal. */
    readonly participacion: number;
    readonly ultima: Dia;
}

export interface ComprasPorProveedor {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly proveedores: number;
    readonly compras: number;
    readonly total: number;
    readonly filas: readonly FilaDeProveedor[];
}

/** Espejo de `GetPurchasesBySupplierHandler` del escritorio. */
export function armarComprasPorProveedor(c: ComprasPorProveedorCrudo): ComprasPorProveedor {
    const total = c.filas.reduce((s, f) => s + f.total, 0);
    return {
        desde: c.desde,
        hasta: c.hasta,
        proveedores: c.filas.length,
        compras: c.filas.reduce((s, f) => s + f.compras, 0),
        total: dinero(total),
        filas: c.filas
            .map((f) => ({
                proveedorId: f.proveedorId,
                proveedor: f.nombre,
                rfc: f.rfc ?? '',
                compras: f.compras,
                total: dinero(f.total),
                promedio: f.compras > 0 ? dinero(f.total / f.compras) : 0,
                participacion: total > 0 ? unDecimal((f.total / total) * 100) : 0,
                ultima: f.ultima,
            }))
            .sort((a, b) => b.total - a.total),
    };
}

// ─── Por producto ───────────────────────────────────────────────────────────────────────────

export interface ComprasPorProductoCrudo {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly productos: readonly {
        productoId: string;
        nombre: string;
        codigo: string | null;
        /** En la unidad base del producto. */
        cantidad: number;
        /** Sin impuesto. */
        costo: number;
        /** Con impuesto. */
        total: number;
        /** En cuántas compras distintas apareció. */
        compras: number;
    }[];
    /** Renglones sin producto, agrupados por su descripción. */
    readonly libres: readonly { descripcion: string; renglones: number; costo: number; total: number }[];
}

export interface FilaDeProductoComprado {
    readonly productoId: string;
    readonly producto: string;
    readonly codigo: string;
    readonly cantidad: number;
    readonly costo: number;
    readonly total: number;
    /** Costo sin impuesto por unidad base, a cuatro decimales. */
    readonly costoUnitario: number;
    readonly compras: number;
}

export interface ComprasPorProducto {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly filas: readonly FilaDeProductoComprado[];
    readonly libres: readonly { descripcion: string; renglones: number; costo: number; total: number }[];
    readonly cantidad: number;
    readonly costo: number;
    readonly total: number;
    readonly totalLibres: number;
}

/** Espejo de `GetPurchasesByProductHandler` del escritorio. */
export function armarComprasPorProducto(c: ComprasPorProductoCrudo): ComprasPorProducto {
    const filas = c.productos
        .map((p) => ({
            productoId: p.productoId,
            producto: p.nombre,
            codigo: p.codigo ?? '',
            cantidad: p.cantidad,
            costo: dinero(p.costo),
            total: dinero(p.total),
            costoUnitario: p.cantidad > 0 ? Math.round((p.costo / p.cantidad) * 10_000) / 10_000 : 0,
            compras: p.compras,
        }))
        .sort((a, b) => b.total - a.total);
    const libres = c.libres
        .map((l) => ({ descripcion: l.descripcion?.trim() || 'Sin descripción', renglones: l.renglones, costo: dinero(l.costo), total: dinero(l.total) }))
        .sort((a, b) => b.total - a.total);
    return {
        desde: c.desde,
        hasta: c.hasta,
        filas,
        libres,
        cantidad: c.productos.reduce((s, p) => s + p.cantidad, 0),
        costo: dinero(c.productos.reduce((s, p) => s + p.costo, 0)),
        total: dinero(c.productos.reduce((s, p) => s + p.total, 0)),
        totalLibres: dinero(c.libres.reduce((s, l) => s + l.total, 0)),
    };
}
