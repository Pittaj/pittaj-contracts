/**
 * @fileoverview (2026-12-17) La familia de reportes de la suite (tanda F1; maqueta
 * `public/mockups/reportes.html` en docs): lo que las dos plataformas tienen que decir **exactamente
 * igual** — los atajos del periodo y a qué fechas resuelven, con qué se compara, cómo se llama el
 * archivo exportado y qué dice el encabezado del papel.
 *
 * Todo trabaja con fechas civiles `YYYY-MM-DD` (ver `fechas.ts`): «hoy» lo da quien llama, ya en
 * la zona del negocio. Así la web y el escritorio resuelven «este mes» al mismo día aunque el
 * navegador esté en otra zona.
 *
 * @module Contracts/Shared
 */
import { fechaMasDias } from './fechas.js';

/**
 * Las cuatro formas de un reporte. Solo cambia cómo se escoge el periodo; el esqueleto es el mismo.
 * - `periodo`: un rango con atajos y comparación (ventas, gastos por concepto, comisiones).
 * - `a-fecha`: un solo día, sin rango ni comparación (saldos, existencias, cuentas por pagar).
 * - `mes-contable`: mes y ejercicio con su estado; la empresa va primero (balanza, IVA, DIOT).
 * - `de-una-cosa`: un rango, pero antes se escoge de qué (kardex, auxiliar).
 */
export type FormaDeReporte = 'periodo' | 'a-fecha' | 'mes-contable' | 'de-una-cosa';

export const FORMAS_DE_REPORTE: readonly FormaDeReporte[] = ['periodo', 'a-fecha', 'mes-contable', 'de-una-cosa'];

/** Un rango civil, los dos extremos incluidos. */
export interface RangoDeFechas {
    readonly desde: string;
    readonly hasta: string;
}

/** Los atajos del selector de periodo, en el orden y con los grupos de la maqueta. */
export type AtajoDePeriodo =
    | 'hoy'
    | 'ayer'
    | 'ultimos-7'
    | 'ultimos-30'
    | 'este-mes'
    | 'mes-pasado'
    | 'ultimos-3-meses'
    | 'este-anio'
    | 'anio-pasado'
    | 'libre';

export const ATAJOS_DE_PERIODO: readonly { readonly grupo: 'Días' | 'Meses' | 'Años' | 'Otro'; readonly atajo: AtajoDePeriodo; readonly etiqueta: string }[] = [
    { grupo: 'Días', atajo: 'hoy', etiqueta: 'Hoy' },
    { grupo: 'Días', atajo: 'ayer', etiqueta: 'Ayer' },
    { grupo: 'Días', atajo: 'ultimos-7', etiqueta: 'Últimos 7 días' },
    { grupo: 'Días', atajo: 'ultimos-30', etiqueta: 'Últimos 30 días' },
    { grupo: 'Meses', atajo: 'este-mes', etiqueta: 'Este mes' },
    { grupo: 'Meses', atajo: 'mes-pasado', etiqueta: 'Mes pasado' },
    { grupo: 'Meses', atajo: 'ultimos-3-meses', etiqueta: 'Últimos 3 meses' },
    { grupo: 'Años', atajo: 'este-anio', etiqueta: 'Este año' },
    { grupo: 'Años', atajo: 'anio-pasado', etiqueta: 'Año pasado' },
    { grupo: 'Otro', atajo: 'libre', etiqueta: 'Rango libre' },
];

/** Los atajos de un reporte «a una fecha». */
export type AtajoDeFecha = 'hoy' | 'fin-mes-pasado' | 'fin-anio-pasado' | 'libre';

export const ATAJOS_DE_FECHA: readonly { readonly atajo: AtajoDeFecha; readonly etiqueta: string }[] = [
    { atajo: 'hoy', etiqueta: 'Hoy' },
    { atajo: 'fin-mes-pasado', etiqueta: 'Fin del mes pasado' },
    { atajo: 'fin-anio-pasado', etiqueta: 'Fin del año pasado' },
    { atajo: 'libre', etiqueta: 'Otra fecha' },
];

const pad = (n: number) => String(n).padStart(2, '0');
const partes = (f: string) => {
    const [a, m, d] = f.split('-').map(Number) as [number, number, number];
    return { a, m, d };
};
const civil = (a: number, m: number, d: number) => `${a}-${pad(m)}-${pad(d)}`;
/** Días del mes `m` (1–12) del año `a`. */
export function diasDelMes(a: number, m: number): number {
    return new Date(Date.UTC(a, m, 0)).getUTCDate();
}
/** El mismo día `meses` meses antes o después; si no existe (31 de febrero), el último del mes. */
export function mismoDiaDeOtroMes(fecha: string, meses: number): string {
    const { a, m, d } = partes(fecha);
    const total = a * 12 + (m - 1) + meses;
    const na = Math.floor(total / 12);
    const nm = (total % 12) + 1;
    return civil(na, nm, Math.min(d, diasDelMes(na, nm)));
}

/**
 * A qué rango resuelve un atajo, contado desde `hoy`. «Este mes» va **del 1 a hoy**, no al fin
 * de mes: el reporte no inventa días que no han pasado. `libre` devuelve `null` (lo da quien
 * escoge en el calendario).
 */
export function resolverPeriodo(atajo: AtajoDePeriodo, hoy: string): RangoDeFechas | null {
    const { a, m } = partes(hoy);
    switch (atajo) {
        case 'hoy':
            return { desde: hoy, hasta: hoy };
        case 'ayer': {
            const ayer = fechaMasDias(hoy, -1);
            return { desde: ayer, hasta: ayer };
        }
        case 'ultimos-7':
            return { desde: fechaMasDias(hoy, -6), hasta: hoy };
        case 'ultimos-30':
            return { desde: fechaMasDias(hoy, -29), hasta: hoy };
        case 'este-mes':
            return { desde: civil(a, m, 1), hasta: hoy };
        case 'mes-pasado': {
            const pm = m === 1 ? 12 : m - 1;
            const pa = m === 1 ? a - 1 : a;
            return { desde: civil(pa, pm, 1), hasta: civil(pa, pm, diasDelMes(pa, pm)) };
        }
        case 'ultimos-3-meses':
            return { desde: mismoDiaDeOtroMes(civil(a, m, 1), -2), hasta: hoy };
        case 'este-anio':
            return { desde: civil(a, 1, 1), hasta: hoy };
        case 'anio-pasado':
            return { desde: civil(a - 1, 1, 1), hasta: civil(a - 1, 12, 31) };
        case 'libre':
            return null;
    }
}

/** A qué fecha resuelve un atajo de «a una fecha». `libre` devuelve `null`. */
export function resolverFecha(atajo: AtajoDeFecha, hoy: string): string | null {
    const { a, m } = partes(hoy);
    switch (atajo) {
        case 'hoy':
            return hoy;
        case 'fin-mes-pasado':
            return fechaMasDias(civil(a, m, 1), -1);
        case 'fin-anio-pasado':
            return civil(a - 1, 12, 31);
        case 'libre':
            return null;
    }
}

/** Cuántos días tiene un rango, contando los dos extremos. */
export function diasDelRango(r: RangoDeFechas): number {
    const ms = Date.parse(`${r.hasta}T00:00:00Z`) - Date.parse(`${r.desde}T00:00:00Z`);
    return Math.round(ms / 86_400_000) + 1;
}

/** Con qué se compara un periodo. */
export type ModoDeComparacion = 'ninguna' | 'anterior' | 'mismo-tramo-mes-anterior' | 'anio-pasado';

export const MODOS_DE_COMPARACION: readonly { readonly modo: ModoDeComparacion; readonly etiqueta: string }[] = [
    { modo: 'ninguna', etiqueta: 'Sin comparar' },
    { modo: 'anterior', etiqueta: 'El periodo anterior, igual de largo' },
    { modo: 'mismo-tramo-mes-anterior', etiqueta: 'El mismo tramo del mes anterior' },
    { modo: 'anio-pasado', etiqueta: 'Las mismas fechas del año pasado' },
];

/**
 * El rango con el que se compara. **Siempre igual de largo**: 109 días contra los 109 anteriores,
 * nunca contra «el mes pasado». «Este mes» al día 16 compara del 1 al 16 contra del 1 al 16 del
 * mes anterior — comparar 16 días con 30 es la trampa más común de un reporte de ventas.
 */
export function periodoDeComparacion(r: RangoDeFechas, modo: ModoDeComparacion): RangoDeFechas | null {
    switch (modo) {
        case 'ninguna':
            return null;
        case 'anterior': {
            const n = diasDelRango(r);
            const hasta = fechaMasDias(r.desde, -1);
            return { desde: fechaMasDias(hasta, -(n - 1)), hasta };
        }
        case 'mismo-tramo-mes-anterior':
            return { desde: mismoDiaDeOtroMes(r.desde, -1), hasta: mismoDiaDeOtroMes(r.hasta, -1) };
        case 'anio-pasado':
            return { desde: mismoDiaDeOtroMes(r.desde, -12), hasta: mismoDiaDeOtroMes(r.hasta, -12) };
    }
}

/** El modo por omisión para un atajo: «este mes» compara contra el mismo tramo del mes anterior. */
export function comparacionPorOmision(atajo: AtajoDePeriodo): ModoDeComparacion {
    return atajo === 'este-mes' ? 'mismo-tramo-mes-anterior' : 'anterior';
}

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** «16 dic 2026». */
export function fechaCortaDeReporte(f: string): string {
    const { a, m, d } = partes(f);
    return `${d} ${MESES_CORTOS[m - 1]} ${a}`;
}

/**
 * Cómo se lee un rango en el selector y en el papel: «16 dic 2026», «1 – 16 dic 2026»,
 * «15 mar – 15 abr 2026», «20 dic 2025 – 5 ene 2026».
 */
export function textoDelRango(r: RangoDeFechas): string {
    const a = partes(r.desde);
    const b = partes(r.hasta);
    if (r.desde === r.hasta) return fechaCortaDeReporte(r.desde);
    if (a.a !== b.a) return `${fechaCortaDeReporte(r.desde)} – ${fechaCortaDeReporte(r.hasta)}`;
    if (a.m !== b.m) return `${a.d} ${MESES_CORTOS[a.m - 1]} – ${b.d} ${MESES_CORTOS[b.m - 1]} ${b.a}`;
    return `${a.d} – ${b.d} ${MESES_CORTOS[b.m - 1]} ${b.a}`;
}

/** «gastos-por-concepto»: minúsculas, sin acentos, guiones. */
export function slugDeReporte(nombre: string): string {
    return nombre
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export type FormatoDeExportacion = 'xlsx' | 'pdf' | 'csv';

/**
 * El nombre del archivo exportado, uno solo en toda la suite:
 * `gastos-por-concepto_2026-12-01_2026-12-16.xlsx`, o con una sola fecha en un reporte a una fecha.
 */
export function nombreDeArchivoDeReporte(reporte: string, periodo: RangoDeFechas | string, formato: FormatoDeExportacion): string {
    const fechas = typeof periodo === 'string' ? periodo : periodo.desde === periodo.hasta ? periodo.desde : `${periodo.desde}_${periodo.hasta}`;
    return `${slugDeReporte(reporte)}_${fechas}.${formato}`;
}

/** Lo que lleva el encabezado de todo papel de la suite (regla 7 de la maqueta). */
export interface EncabezadoDeReporte {
    readonly reporte: string;
    readonly razonSocial: string | null;
    readonly rfc: string | null;
    readonly sucursal: string | null;
    readonly periodo: string;
    readonly filtros: readonly string[];
    readonly quien: string | null;
    /** Instante ISO de cuando se generó. */
    readonly cuando: string;
}

/** Las líneas del encabezado del papel, en el orden en que se imprimen. */
export function lineasDelEncabezado(e: EncabezadoDeReporte): readonly string[] {
    return [
        [e.razonSocial, e.rfc].filter(Boolean).join(' · ') || 'Pittaj',
        [e.reporte, e.periodo, e.sucursal].filter(Boolean).join(' · '),
        ...(e.filtros.length > 0 ? [`Filtros: ${e.filtros.join(' · ')}`] : []),
        `Generado ${e.cuando.slice(0, 16).replace('T', ' ')}${e.quien ? ` por ${e.quien}` : ''}`,
    ];
}

/**
 * Cómo se lee una cifra contra su comparación: «+12 % vs. 1 – 16 nov». `subirEsBueno` decide el
 * color: un gasto que sube es malo, una venta que sube es buena (regla 4 de la maqueta).
 */
export function variacion(actual: number, anterior: number, subirEsBueno: boolean): { readonly texto: string; readonly malo: boolean | null } {
    if (anterior === 0) return { texto: actual === 0 ? 'igual' : 'sin dato anterior', malo: null };
    const pct = ((actual - anterior) / Math.abs(anterior)) * 100;
    const redondo = Math.round(pct);
    if (redondo === 0) return { texto: 'igual', malo: null };
    return { texto: `${redondo > 0 ? '+' : '−'}${Math.abs(redondo)} %`, malo: redondo > 0 ? !subirEsBueno : subirEsBueno };
}
