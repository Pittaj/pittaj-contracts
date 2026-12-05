/**
 * @fileoverview La portada de una app («Inicio»): la misma plantilla en todas las apps, en la web
 * y en el escritorio (`historico/2026-11-portadas.md` de docs, PO-1…PO-5).
 *
 * Cada app tiene un `GET /api/<app>/portada` que devuelve esto YA CALCULADO, textos incluidos: la
 * web y el escritorio solo lo pintan, así que no pueden dar cifras ni palabras distintas (PO-4).
 *
 * Las rutas (`ruta`) son relativas a la app y son las del catálogo de la suite (`suite/catalogo.ts`),
 * que la web y el escritorio comparten. Si el escritorio todavía no tiene esa pantalla, pinta el
 * texto sin enlace.
 *
 * @module Contracts/Portada
 */

/** Cómo se escribe un número. El cliente lo formatea en es-MX; los textos ya vienen escritos. */
export type FormatoDeCifra = 'dinero' | 'numero' | 'porcentaje';

/** Qué tan urgente es un aviso: decide el orden y el color del punto. */
export type GravedadDeAviso = 'alta' | 'media';

/** Un enlace a una pantalla de la misma app. */
export interface EnlaceDePortada {
    readonly texto: string;
    /** Relativa a la app, como en el catálogo: `conciliacion`, `reportes/saldos`. */
    readonly ruta: string;
}

/** Zona 2 · un renglón de «Requiere atención». Solo lo que pide hacer algo. */
export interface AvisoDePortada {
    /** Estable entre llamadas: sirve de llave al pintar. */
    readonly id: string;
    readonly gravedad: GravedadDeAviso;
    readonly texto: string;
    readonly accion: EnlaceDePortada;
}

/** Zona 3 · una cifra clave. Siempre son cuatro. */
export interface CifraDePortada {
    readonly id: string;
    /** null cuando todavía no se sabe (sin conteos, sin ventas): se pinta «—», nunca un 0 que miente. */
    readonly valor: number | null;
    readonly formato: FormatoDeCifra;
    /** Lo que es: «Disponible», «Entró este mes». */
    readonly etiqueta: string;
    /** Una línea de contexto. */
    readonly detalle: string | null;
    /** Cambio contra el periodo anterior, en puntos porcentuales; null si no hay con qué comparar. */
    readonly variacion: number | null;
    /** Si subir es bueno (ventas) o malo (gastos): decide el color de la variación. */
    readonly subirEsBueno: boolean;
    /**
     * A dónde lleva, con el texto «Ver … →» que aparece al pasar el ratón. null cuando esa
     * pantalla no está al alcance (ver `portadaAlcanzable`): la cifra se muestra sin enlace.
     */
    readonly enlace: EnlaceDePortada | null;
}

/** Zona 4 · una barra del panorama. */
export interface BarraDePortada {
    readonly id: string;
    readonly etiqueta: string;
    readonly valor: number;
    readonly formato: FormatoDeCifra;
    /** Largo de la barra, de 0 a 1, contra la mayor. */
    readonly proporcion: number;
    /** Para «Otros» o lo que no es del mismo tipo: se pinta más claro. */
    readonly atenuada: boolean;
    readonly ruta: string | null;
}

export interface PanoramaDePortada {
    readonly titulo: string;
    readonly barras: readonly BarraDePortada[];
    /** Una línea bajo las barras (por ejemplo, el reparto por método de pago); null si no hay. */
    readonly nota: string | null;
    readonly verTodo: EnlaceDePortada | null;
}

/** El tono de la etiqueta de un movimiento: entra, sale o ninguno de los dos. */
export type TonoDeMovimiento = 'entra' | 'sale' | 'neutro';

/** Zona 5 · uno de los últimos movimientos. */
export interface MovimientoDePortada {
    readonly id: string;
    /** ISO 8601: el cliente lo escribe como «Hoy, 5:42 p.m.», «Ayer…» o «27 nov». */
    readonly cuando: string;
    readonly etiqueta: string;
    readonly tono: TonoDeMovimiento;
    readonly texto: string;
    /** Con signo: negativo si sale. null si el movimiento no tiene importe. */
    readonly importe: number | null;
    readonly ruta: string | null;
}

export interface RecienteDePortada {
    readonly movimientos: readonly MovimientoDePortada[];
    readonly verTodo: EnlaceDePortada | null;
}

/** Antes del primer dato: los pasos para empezar, en lugar de las zonas 2 a 5 (PO-3). */
export interface PrimerosPasosDePortada {
    readonly texto: string;
    readonly pasos: readonly EnlaceDePortada[];
}

/** Lo que devuelve `GET /api/<app>/portada`. */
export interface PortadaResponse {
    /** La línea bajo el nombre de la app: «Noviembre 2026 · 3 cuentas · …». */
    readonly contexto: string;
    readonly atencion: readonly AvisoDePortada[];
    readonly cifras: readonly CifraDePortada[];
    readonly panorama: PanoramaDePortada | null;
    readonly reciente: RecienteDePortada | null;
    /** Zona 6. */
    readonly accesos: readonly EnlaceDePortada[];
    /** Presente solo cuando la app aún no tiene datos: entonces se muestran los pasos y nada más. */
    readonly primerosPasos: PrimerosPasosDePortada | null;
    /** Cuándo se calculó (ISO 8601). */
    readonly calculadaEn: string;
}

/** Hasta cuántos avisos se muestran (PO-1). */
export const MAXIMO_DE_AVISOS = 5;

/** Ordena los avisos de lo más urgente a lo menos y se queda con los primeros cinco. */
export function ordenarAvisos(avisos: readonly AvisoDePortada[]): AvisoDePortada[] {
    const peso: Record<GravedadDeAviso, number> = { alta: 0, media: 1 };
    return [...avisos].sort((a, b) => peso[a.gravedad] - peso[b.gravedad]).slice(0, MAXIMO_DE_AVISOS);
}

/** La proporción de cada barra contra la mayor (0 a 1). Con todas en cero, todas en cero. */
export function proporciones(valores: readonly number[]): number[] {
    const mayor = Math.max(0, ...valores.map((v) => Math.abs(v)));
    return valores.map((v) => (mayor === 0 ? 0 : Math.min(1, Math.abs(v) / mayor)));
}

/** Variación porcentual redondeada a entero; null si no hay base con qué comparar. */
export function variacion(actual: number, anterior: number): number | null {
    if (!Number.isFinite(anterior) || anterior === 0) return null;
    return Math.round(((actual - anterior) / Math.abs(anterior)) * 100);
}

/** Dinero en es-MX con centavos: «$18,640.00». Para escribir importes dentro de un texto. */
export function dinero(n: number): string {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n);
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** «5:42 p.m.»: la hora como la escribe la gente en México, sin depender del navegador. */
function hora(d: Date): string {
    const h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, '0');
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${m} ${h < 12 ? 'a.m.' : 'p.m.'}`;
}

/**
 * Cuándo pasó un movimiento, corto: «Hoy, 5:42 p.m.», «Ayer, 9:10 a.m.», «27 nov» y, de otro
 * año, «27 nov 2025». En la hora local de quien mira. El escritorio tiene la misma regla en
 * `Portada.CuandoCorto` con las mismas pruebas.
 */
export function cuandoCorto(iso: string, ahora: Date = new Date()): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const dia = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diferencia = Math.round((dia(ahora) - dia(d)) / 86_400_000);
    if (diferencia === 0) return `Hoy, ${hora(d)}`;
    if (diferencia === 1) return `Ayer, ${hora(d)}`;
    const base = `${d.getDate()} ${MESES[d.getMonth()]}`;
    return d.getFullYear() === ahora.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/**
 * La portada sin enlaces a lo que no está al alcance de quien mira: un módulo apagado para este
 * negocio (Bancos sencillo apaga Calendario y Conciliación) o, en el escritorio, una pantalla que
 * allá todavía no existe. Un enlace así no da error: saca al usuario a otra parte.
 *
 * - **Los avisos sin a dónde ir se quitan**: «Requiere atención» es solo lo que pide hacer algo,
 *   y si no hay dónde hacerlo, no es de esta portada.
 * - **Cifras, barras y movimientos se quedan**, sin enlace: el dato sigue siendo cierto.
 * - **Los accesos y los primeros pasos** que no se alcanzan se quitan.
 *
 * El escritorio aplica la misma regla en `Portada.Alcanzable`, con las mismas pruebas.
 */
export function portadaAlcanzable(p: PortadaResponse, alcanza: (ruta: string) => boolean): PortadaResponse {
    const enlace = (e: EnlaceDePortada | null) => (e && alcanza(e.ruta) ? e : null);
    const ruta = (r: string | null) => (r && alcanza(r) ? r : null);
    return {
        ...p,
        atencion: p.atencion.filter((a) => alcanza(a.accion.ruta)),
        cifras: p.cifras.map((c) => ({ ...c, enlace: enlace(c.enlace) })),
        panorama: p.panorama && {
            ...p.panorama,
            barras: p.panorama.barras.map((b) => ({ ...b, ruta: ruta(b.ruta) })),
            verTodo: enlace(p.panorama.verTodo),
        },
        reciente: p.reciente && {
            movimientos: p.reciente.movimientos.map((m) => ({ ...m, ruta: ruta(m.ruta) })),
            verTodo: enlace(p.reciente.verTodo),
        },
        accesos: p.accesos.filter((a) => alcanza(a.ruta)),
        primerosPasos: p.primerosPasos && {
            ...p.primerosPasos,
            pasos: p.primerosPasos.pasos.filter((a) => alcanza(a.ruta)),
        },
    };
}

// Las portadas que el escritorio arma sin internet (excepción de PO-4), con su espejo en C#.
export * from './inventario.js';
export * from './compras.js';
export * from './trastienda.js';
export * from './produccion.js';
