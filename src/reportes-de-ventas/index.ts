/**
 * @fileoverview Los cuatro reportes de Ventas: por periodo, por cliente, por producto y por caja y
 * cajero (paridad P2).
 * @module Contracts/ReportesDeVentas
 *
 * El escritorio los tenía desde antes y los calcula sobre su base local
 * (`Pittaj.Application/Reports/Queries`). La nube junta con SQL los grupos y aquí se arma lo demás
 * con las MISMAS reglas, para que las dos den la misma cifra:
 *
 * - **Lo vendido** son los tickets COMPLETADOS **y las ventas sin caja EMITIDAS** (`VSC-…`, por su
 *   fecha de emisión), la misma regla que el inicio de Ventas. Neto = el total de cada una. Bruto =
 *   la suma de subtotales. Descuento = descuento de línea + promociones. Hasta el QA del
 *   2026-12-29 solo contaban los tickets, y el reporte del mes decía una cuarta parte del inicio.
 * - Una venta sin caja **nace a crédito**: en «por método» sale como `FACTURA_A_CREDITO` (lo que
 *   se cobre después es de Pagos recibidos), y en «por caja» como un renglón `FACTURAS_SIN_CAJA`. «Por cajero» sigue siendo solo de la
 *   caja: quien emite una factura no está cobrando en un turno.
 *   Sus renglones sin producto (conceptos) salen en «por producto» por su descripción.
 * - **El periodo anterior** es el equivalente inmediato: si se pidió un mes entero, el mes anterior
 *   entero; si no, los mismos días justo antes (`PeriodMath.PreviousEquivalent`).
 * - **La variación** no se inventa: si el periodo anterior vendió 0, es `null`, no «+100 %».
 * - **Margen** = utilidad / ingreso sin impuesto, a un decimal; el costo es el de las salidas por
 *   venta del periodo (promedio vigente al vender).
 */

const dinero = (n: number) => Math.round(n * 100) / 100;
const unDecimal = (n: number) => Math.round(n * 10) / 10;

// ─── Periodo ────────────────────────────────────────────────────────────────────────────────

/** Un día del calendario del negocio, `AAAA-MM-DD`. */
export type Dia = string;

const aFecha = (d: Dia) => new Date(`${d}T00:00:00Z`);
const aDia = (f: Date): Dia => f.toISOString().slice(0, 10);
const masDias = (d: Dia, n: number): Dia => {
    const f = aFecha(d);
    f.setUTCDate(f.getUTCDate() + n);
    return aDia(f);
};
const ultimoDelMes = (d: Dia): Dia => {
    const f = aFecha(d);
    return aDia(new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)));
};

/**
 * Los días que pide un reporte (`?desde=&hasta=`, `AAAA-MM-DD`, inclusive). Sin ellos, el mes en
 * curso hasta `hoy`. `null` si vienen mal o al revés. Lo usan las rutas de Ventas y de Compras.
 */
export function diasDelReporte(desde: string | undefined, hasta: string | undefined, hoy: Dia): { desde: Dia; hasta: Dia } | null {
    const d = desde ?? `${hoy.slice(0, 8)}01`;
    const h = hasta ?? hoy;
    const valido = (x: string) => /^\d{4}-\d{2}-\d{2}$/.test(x) && aDia(aFecha(x)) === x;
    if (!valido(d) || !valido(h) || h < d) return null;
    return { desde: d, hasta: h };
}

/** ¿Es `[desde, hasta]` un mes de calendario completo? */
export function esMesCompleto(desde: Dia, hasta: Dia): boolean {
    return desde.endsWith('-01') && hasta === ultimoDelMes(desde);
}

/**
 * El periodo con el que se compara `[desde, hasta]` (los dos inclusive). Espejo de
 * `PeriodMath.PreviousEquivalent` del escritorio.
 */
export function periodoAnterior(desde: Dia, hasta: Dia): { desde: Dia; hasta: Dia } {
    if (hasta < desde) return { desde, hasta };
    if (esMesCompleto(desde, hasta)) {
        const f = aFecha(desde);
        const inicio = aDia(new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() - 1, 1)));
        return { desde: inicio, hasta: masDias(desde, -1) };
    }
    const dias = Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / 86_400_000) + 1;
    return { desde: masDias(desde, -dias), hasta: masDias(desde, -1) };
}

/** Variación del actual contra el anterior, a un decimal. `null` si el anterior fue 0. */
export function variacionPorcentual(actual: number, anterior: number): number | null {
    if (anterior === 0) return null;
    return unDecimal(((actual - anterior) / Math.abs(anterior)) * 100);
}

export interface TotalesCrudos {
    readonly tickets: number;
    readonly bruto: number;
    readonly descuento: number;
    readonly impuesto: number;
    readonly neto: number;
}

export interface TotalesDelPeriodo extends TotalesCrudos {
    readonly ticketPromedio: number;
}

const totales = (t: TotalesCrudos): TotalesDelPeriodo => ({
    tickets: t.tickets,
    bruto: dinero(t.bruto),
    descuento: dinero(t.descuento),
    impuesto: dinero(t.impuesto),
    neto: dinero(t.neto),
    ticketPromedio: t.tickets > 0 ? dinero(t.neto / t.tickets) : 0,
});

export interface VentasPorPeriodoCrudo {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly actual: TotalesCrudos;
    readonly anterior: TotalesCrudos;
    readonly porDia: readonly { dia: Dia; tickets: number; total: number }[];
    readonly porMetodo: readonly { metodo: string; pagos: number; total: number }[];
    readonly porSucursal: readonly { sucursal: string | null; tickets: number; total: number }[];
    /**
     * Por tasa de impuesto, de los renglones: `tasa` en fracción (0.16), `base` = subtotal − descuento y
     * `impuesto` lo trasladado. Es la regla de «Por impuesto» del escritorio (`GetSalesReportHandler`).
     * Opcional para no romper a quien arme el crudo sin ella.
     */
    readonly porImpuesto?: readonly { tasa: number; base: number; impuesto: number }[];
}

export interface VentasPorPeriodo {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly anteriorDesde: Dia;
    readonly anteriorHasta: Dia;
    readonly actual: TotalesDelPeriodo;
    readonly anterior: TotalesDelPeriodo;
    readonly variacion: number | null;
    readonly porDia: readonly { dia: Dia; tickets: number; total: number }[];
    readonly porMetodo: readonly { metodo: string; pagos: number; total: number }[];
    readonly porSucursal: readonly { sucursal: string; tickets: number; total: number }[];
    /** Por tasa, de menor a mayor: `tasa` en por ciento (16), a dos decimales, como el escritorio. */
    readonly porImpuesto: readonly { tasa: number; base: number; impuesto: number }[];
}

/** Junta los renglones por tasa en por ciento (0.16 y 0.1600001 son la misma: 16). */
export function agruparPorImpuesto(
    filas: readonly { tasa: number; base: number; impuesto: number }[],
): { tasa: number; base: number; impuesto: number }[] {
    const por = new Map<number, { base: number; impuesto: number }>();
    for (const f of filas) {
        const tasa = Math.round(f.tasa * 100 * 100) / 100;
        const a = por.get(tasa) ?? { base: 0, impuesto: 0 };
        a.base += f.base;
        a.impuesto += f.impuesto;
        por.set(tasa, a);
    }
    return [...por.entries()]
        .sort(([a], [b]) => a - b)
        .map(([tasa, a]) => ({ tasa, base: dinero(a.base), impuesto: dinero(a.impuesto) }));
}

export function armarVentasPorPeriodo(c: VentasPorPeriodoCrudo): VentasPorPeriodo {
    const previo = periodoAnterior(c.desde, c.hasta);
    const actual = totales(c.actual);
    const anterior = totales(c.anterior);
    return {
        desde: c.desde,
        hasta: c.hasta,
        anteriorDesde: previo.desde,
        anteriorHasta: previo.hasta,
        actual,
        anterior,
        variacion: variacionPorcentual(actual.neto, anterior.neto),
        porDia: [...c.porDia].sort((a, b) => a.dia.localeCompare(b.dia)).map((d) => ({ ...d, total: dinero(d.total) })),
        porMetodo: [...c.porMetodo].sort((a, b) => b.total - a.total).map((m) => ({ ...m, total: dinero(m.total) })),
        porSucursal: [...c.porSucursal]
            .sort((a, b) => b.total - a.total)
            .map((s) => ({ sucursal: s.sucursal?.trim() || '—', tickets: s.tickets, total: dinero(s.total) })),
        porImpuesto: agruparPorImpuesto(c.porImpuesto ?? []),
    };
}

// ─── Por cliente ────────────────────────────────────────────────────────────────────────────

export const PUBLICO_EN_GENERAL = 'Público en general';

export interface VentasPorClienteCrudo {
    readonly desde: Dia;
    readonly hasta: Dia;
    /** `clienteId` null = venta sin cliente. `nombre` null = el cliente ya no existe. */
    readonly filas: readonly { clienteId: string | null; nombre: string | null; tickets: number; total: number }[];
}

export interface FilaDeCliente {
    readonly cliente: string;
    readonly tickets: number;
    readonly total: number;
    readonly ticketPromedio: number;
    /** Porcentaje del neto del periodo, a un decimal. */
    readonly participacion: number;
}

export interface VentasPorCliente {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly clientes: number;
    readonly tickets: number;
    readonly neto: number;
    readonly ticketPromedio: number;
    readonly filas: readonly FilaDeCliente[];
}

/** Espejo de `SalesByCustomerViewModel` del escritorio. */
export function armarVentasPorCliente(c: VentasPorClienteCrudo): VentasPorCliente {
    const tickets = c.filas.reduce((s, f) => s + f.tickets, 0);
    const neto = c.filas.reduce((s, f) => s + f.total, 0);
    const filas = c.filas
        .map((f) => ({
            cliente: f.clienteId ? f.nombre?.trim() || 'Cliente' : PUBLICO_EN_GENERAL,
            tickets: f.tickets,
            total: dinero(f.total),
            ticketPromedio: f.tickets > 0 ? dinero(f.total / f.tickets) : 0,
            participacion: neto > 0 ? unDecimal((f.total / neto) * 100) : 0,
        }))
        .sort((a, b) => b.total - a.total);
    return {
        desde: c.desde,
        hasta: c.hasta,
        clientes: filas.length,
        tickets,
        neto: dinero(neto),
        ticketPromedio: tickets > 0 ? dinero(neto / tickets) : 0,
        filas,
    };
}

// ─── Por producto ───────────────────────────────────────────────────────────────────────────

export interface VentasPorProductoCrudo {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly filas: readonly {
        productoId: string;
        nombre: string;
        codigo: string | null;
        /** En la unidad en que se vendió. */
        cantidad: number;
        /** Lo cobrado, con impuesto. */
        importe: number;
        /** Ingreso sin impuesto (base gravable). */
        ingreso: number;
        /** Costo de las salidas por venta del periodo; 0 si no hay. */
        costo: number;
    }[];
}

export interface FilaDeProducto {
    readonly producto: string;
    readonly codigo: string;
    readonly cantidad: number;
    readonly importe: number;
    readonly ingreso: number;
    readonly costo: number;
    readonly utilidad: number;
    readonly margen: number;
    readonly tieneCosto: boolean;
}

export interface VentasPorProducto {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly filas: readonly FilaDeProducto[];
    readonly cantidad: number;
    readonly importe: number;
    readonly ingreso: number;
    readonly costo: number;
    /** De los productos con costo: la utilidad y el margen del total se miden solo con ellos. */
    readonly utilidad: number;
    readonly margen: number;
    readonly hayCostos: boolean;
    /** Ingreso sin impuesto de los productos con costo: la base de la utilidad y el margen. */
    readonly ingresoConCosto: number;
    /** Cuántos productos vendidos no tienen costo y quedan fuera de la utilidad y el margen. */
    readonly sinCosto: number;
}

const margen = (utilidad: number, ingreso: number) => (ingreso > 0 ? unDecimal((utilidad / ingreso) * 100) : 0);

/** Espejo de `GetProductSalesReportHandler` del escritorio. */
export function armarVentasPorProducto(c: VentasPorProductoCrudo): VentasPorProducto {
    const filas = c.filas
        .map((f) => {
            const utilidad = f.ingreso - f.costo;
            return {
                producto: f.nombre,
                codigo: f.codigo ?? '',
                cantidad: f.cantidad,
                importe: dinero(f.importe),
                ingreso: dinero(f.ingreso),
                costo: dinero(f.costo),
                utilidad: dinero(utilidad),
                margen: margen(utilidad, f.ingreso),
                tieneCosto: f.costo > 0,
            };
        })
        .sort((a, b) => b.importe - a.importe);
    const ingreso = c.filas.reduce((s, f) => s + f.ingreso, 0);
    const costo = c.filas.reduce((s, f) => s + f.costo, 0);
    // Un producto sin costo (un servicio, uno vendido sin existencia) no deja «todo de utilidad»:
    // no se sabe cuánto deja. Sumarlo al total inflaba el margen; se queda fuera y se avisa.
    const conCosto = c.filas.filter((f) => f.costo > 0);
    const ingresoConCosto = conCosto.reduce((s, f) => s + f.ingreso, 0);
    return {
        desde: c.desde,
        hasta: c.hasta,
        filas,
        cantidad: c.filas.reduce((s, f) => s + f.cantidad, 0),
        importe: dinero(c.filas.reduce((s, f) => s + f.importe, 0)),
        ingreso: dinero(ingreso),
        costo: dinero(costo),
        utilidad: dinero(ingresoConCosto - costo),
        margen: margen(ingresoConCosto - costo, ingresoConCosto),
        hayCostos: conCosto.length > 0,
        ingresoConCosto: dinero(ingresoConCosto),
        sinCosto: c.filas.length - conCosto.length,
    };
}

// ─── Por caja y cajero ──────────────────────────────────────────────────────────────────────

/** «Por método»: lo que se vendió con una factura sin caja, que nace a crédito. */
export const FACTURA_A_CREDITO = 'Factura a crédito';

/** «Por caja»: el renglón de las ventas sin caja. */
export const FACTURAS_SIN_CAJA = 'Facturas sin caja';

const GUID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

/**
 * Cómo se llama el renglón de una caja. La clave es la caja si el turno la estampó, y si no el
 * equipo: así no se mezclan en un renglón los turnos sin caja de equipos distintos. Espejo de
 * `RegisterLabel` del escritorio.
 */
export function nombreDeLaCaja(registerId: string | null, registerName: string | null, deviceId: string | null): string {
    if (registerId?.trim()) return registerName?.trim() || 'Caja sin nombre';
    const equipo = deviceId?.trim() ?? '';
    if (!equipo) return 'Sin caja identificada';
    if (!GUID.test(equipo)) return `Sin caja identificada (${equipo})`;
    return `Sin caja identificada (equipo ${equipo.replace(/-/g, '').slice(-6).toUpperCase()})`;
}

/** Espejo de `CashierName` del escritorio. */
export function nombreDelCajero(userName: string | null, userId: string | null): string {
    if (userName?.trim()) return userName.trim();
    if (!userId?.trim()) return 'Sin operador';
    return `Operador ${userId.length > 6 ? userId.slice(-6) : userId}`;
}

export interface VentasPorCajaYCajeroCrudo {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly porCaja: readonly {
        registerId: string | null;
        registerName: string | null;
        deviceId: string | null;
        /** El renglón de las ventas sin caja (`FACTURAS_SIN_CAJA`). */
        sinCaja?: boolean;
        sucursales: readonly string[];
        tickets: number;
        total: number;
    }[];
    readonly porCajero: readonly {
        userId: string | null;
        userName: string | null;
        tickets: number;
        total: number;
        /** ISO; la hora la pinta quien muestra. */
        primera: string | null;
        ultima: string | null;
    }[];
}

export interface VentasPorCajaYCajero {
    readonly desde: Dia;
    readonly hasta: Dia;
    readonly tickets: number;
    readonly neto: number;
    readonly porCaja: readonly { caja: string; sucursal: string; tickets: number; total: number; ticketPromedio: number }[];
    readonly porCajero: readonly {
        cajero: string;
        tickets: number;
        total: number;
        ticketPromedio: number;
        primera: string | null;
        ultima: string | null;
    }[];
}

/** Espejo de `GetRegisterCashierReportHandler` del escritorio. */
export function armarVentasPorCajaYCajero(c: VentasPorCajaYCajeroCrudo): VentasPorCajaYCajero {
    const tickets = c.porCaja.reduce((s, f) => s + f.tickets, 0);
    const neto = c.porCaja.reduce((s, f) => s + f.total, 0);
    return {
        desde: c.desde,
        hasta: c.hasta,
        tickets,
        neto: dinero(neto),
        porCaja: c.porCaja
            .map((f) => {
                const sucursales = [...new Set(f.sucursales.map((s) => s?.trim() || '—'))];
                return {
                    caja: f.sinCaja ? FACTURAS_SIN_CAJA : nombreDeLaCaja(f.registerId, f.registerName, f.deviceId),
                    sucursal: sucursales.length === 0 ? '—' : sucursales.join(', '),
                    tickets: f.tickets,
                    total: dinero(f.total),
                    ticketPromedio: f.tickets > 0 ? dinero(f.total / f.tickets) : 0,
                };
            })
            .sort((a, b) => b.total - a.total),
        porCajero: c.porCajero
            .map((f) => ({
                cajero: nombreDelCajero(f.userName, f.userId),
                tickets: f.tickets,
                total: dinero(f.total),
                ticketPromedio: f.tickets > 0 ? dinero(f.total / f.tickets) : 0,
                primera: f.primera,
                ultima: f.ultima,
            }))
            .sort((a, b) => b.total - a.total),
    };
}
