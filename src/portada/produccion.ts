/**
 * @fileoverview La portada de Producción (plan-portadas, P6).
 *
 * **La excepción de PO-4.** Las órdenes se capturan y se terminan en el escritorio sin internet, así
 * que el panorama se arma en cada punta con lo suyo: la nube con SQL
 * (`GET /api/production-orders/portada`) y el escritorio con su base local. Las dos aplican esta
 * regla —el escritorio con su espejo `PortadaDeProduccion`, mismos casos de prueba—.
 *
 * **Se mide en dinero, no en cantidad**: sumar kilos de pan con piezas de pastel no dice nada; el
 * costo de lo producido sí se puede sumar.
 *
 * @module Contracts/Portada
 */
import {
    dinero,
    ordenarAvisos,
    proporciones,
    type AvisoDePortada,
    type CifraDePortada,
    type MovimientoDePortada,
    type PortadaResponse,
} from './index.js';

export type EstadoDeOrden = 'DRAFT' | 'RELEASED' | 'COMPLETED' | 'CANCELLED';

export interface OrdenReciente {
    readonly id: string;
    readonly folio: string;
    readonly producto: string;
    readonly estado: EstadoDeOrden;
    /** Lo producido si está terminada; lo planeado si no. */
    readonly cantidad: number;
    /** Costo de lo producido; 0 si no se ha terminado. */
    readonly costo: number;
    /** ISO 8601: cuándo se terminó, o cuándo se creó si no. */
    readonly cuando: string;
}

export interface ProducidoPorProducto {
    readonly productId: string;
    readonly nombre: string;
    readonly costo: number;
    readonly ordenes: number;
}

export interface PanoramaDeProduccion {
    /** 1–12 y el año del mes en curso. */
    readonly mes: number;
    readonly anio: number;
    /** ¿Hay alguna receta u orden, de cuando sea? Sin ninguna van los primeros pasos. */
    readonly hayProduccion: boolean;
    readonly recetasActivas: number;
    /** Lo terminado en el mes: órdenes, costo, y lo producido contra lo planeado (para el rendimiento). */
    readonly delMes: { readonly ordenes: number; readonly costo: number; readonly producido: number; readonly planeado: number };
    readonly deHoy: { readonly ordenes: number; readonly costo: number };
    /** Sin terminar: las liberadas ya apartaron sus insumos. */
    readonly pendientes: { readonly borradores: number; readonly liberadas: number; readonly diasDeLaMasVieja: number | null };
    /** Lo terminado en el mes por producto, del que más costó al que menos. */
    readonly porProducto: readonly ProducidoPorProducto[];
    /** Las últimas órdenes, de la más nueva a la más vieja. */
    readonly recientes: readonly OrdenReciente[];
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Debajo de esto, el rendimiento pide que alguien revise las recetas o la merma. */
export const RENDIMIENTO_ESPERADO = 95;
/** Debajo de esto, ya es grave. */
export const RENDIMIENTO_GRAVE = 85;

const ETIQUETAS: Record<EstadoDeOrden, string> = {
    COMPLETED: 'Terminada',
    RELEASED: 'Liberada',
    DRAFT: 'Borrador',
    CANCELLED: 'Cancelada',
};

/** «12» o «2.5». */
function cantidad(n: number): string {
    return new Intl.NumberFormat('es-MX', { maximumFractionDigits: 3 }).format(n);
}

export function armarPortadaDeProduccion(p: PanoramaDeProduccion, ahora: Date = new Date()): PortadaResponse {
    const contexto = `${capital(MESES[p.mes - 1]!)} ${p.anio} · ${plural(p.delMes.ordenes, 'orden terminada', 'órdenes terminadas')} · ${plural(p.recetasActivas, 'receta activa', 'recetas activas')}`;
    const accesos = [
        { texto: 'Órdenes de producción', ruta: 'ordenes' },
        { texto: 'Producción del día', ruta: 'produccion-dia' },
        { texto: 'Recetas', ruta: 'recetas' },
        { texto: 'Costos de producción', ruta: 'reportes/costos' },
    ];

    // PO-3 · Sin recetas ni órdenes no hay nada que medir.
    if (!p.hayProduccion) {
        return {
            contexto,
            atencion: [],
            cifras: [],
            panorama: null,
            reciente: null,
            accesos: [],
            primerosPasos: {
                texto: 'Producción lleva lo que fabricas: con qué insumos, cuánto sale y cuánto cuesta. Para empezar:',
                pasos: [
                    { texto: 'Escribe la receta de lo que produces', ruta: 'recetas' },
                    { texto: 'Captura tu primera orden de producción', ruta: 'ordenes' },
                    { texto: 'Revisa cómo se costea en la configuración', ruta: 'configuracion/general' },
                ],
            },
            calculadaEn: ahora.toISOString(),
        };
    }

    const rendimiento =
        p.delMes.planeado > 0 ? Math.round((p.delMes.producido / p.delMes.planeado) * 1000) / 10 : null;

    // ── Requiere atención ──
    const avisos: AvisoDePortada[] = [];
    const { borradores, liberadas, diasDeLaMasVieja } = p.pendientes;
    if (liberadas > 0) {
        avisos.push({
            id: 'liberadas',
            gravedad: diasDeLaMasVieja !== null && diasDeLaMasVieja > 2 ? 'alta' : 'media',
            texto: `${plural(liberadas, 'orden liberada tiene', 'órdenes liberadas tienen')} los insumos apartados y no se ${liberadas === 1 ? 'ha' : 'han'} terminado${diasDeLaMasVieja ? ` — la más vieja lleva ${plural(diasDeLaMasVieja, 'día', 'días')}` : ''}.`,
            accion: { texto: 'Ver órdenes', ruta: 'ordenes' },
        });
    }
    if (borradores > 0) {
        avisos.push({
            id: 'borradores',
            gravedad: 'media',
            texto: `${plural(borradores, 'orden en borrador', 'órdenes en borrador')} sin liberar: no apartan insumos hasta liberarse.`,
            accion: { texto: 'Ver órdenes', ruta: 'ordenes' },
        });
    }
    if (rendimiento !== null && rendimiento < RENDIMIENTO_ESPERADO) {
        avisos.push({
            id: 'rendimiento',
            gravedad: rendimiento < RENDIMIENTO_GRAVE ? 'alta' : 'media',
            texto: `El rendimiento del mes va en ${rendimiento}%: se produjo menos de lo planeado.`,
            accion: { texto: 'Ver rendimiento', ruta: 'reportes/rendimiento' },
        });
    }
    if (p.recetasActivas === 0) {
        avisos.push({
            id: 'sin-recetas',
            gravedad: 'media',
            texto: 'No hay recetas activas: sin receta, cada orden se captura y se costea a mano.',
            accion: { texto: 'Ver recetas', ruta: 'recetas' },
        });
    }

    // ── Cifras ──
    const cifras: CifraDePortada[] = [
        {
            id: 'hoy',
            valor: p.deHoy.ordenes,
            formato: 'numero',
            etiqueta: 'Terminadas hoy',
            detalle: p.deHoy.ordenes > 0 ? `por ${dinero(p.deHoy.costo)} de costo` : 'ninguna todavía',
            variacion: null,
            subirEsBueno: true,
            enlace: { texto: 'Ver producción del día', ruta: 'produccion-dia' },
        },
        {
            id: 'costo',
            valor: p.delMes.costo,
            formato: 'dinero',
            etiqueta: 'Costo producido del mes',
            detalle: `en ${plural(p.delMes.ordenes, 'orden terminada', 'órdenes terminadas')}`,
            variacion: null,
            subirEsBueno: true,
            enlace: { texto: 'Ver costos', ruta: 'reportes/costos' },
        },
        {
            id: 'rendimiento',
            valor: rendimiento,
            formato: 'porcentaje',
            etiqueta: 'Rendimiento',
            detalle: rendimiento === null ? 'sin órdenes terminadas este mes' : 'lo producido contra lo planeado',
            variacion: null,
            subirEsBueno: true,
            enlace: { texto: 'Ver rendimiento', ruta: 'reportes/rendimiento' },
        },
        {
            id: 'pendientes',
            valor: borradores + liberadas,
            formato: 'numero',
            etiqueta: 'Órdenes sin terminar',
            detalle: borradores + liberadas === 0 ? 'todo terminado' : `${plural(liberadas, 'liberada', 'liberadas')} · ${plural(borradores, 'en borrador', 'en borrador')}`,
            variacion: null,
            subirEsBueno: false,
            enlace: { texto: 'Ver órdenes', ruta: 'ordenes' },
        },
    ];

    // ── Panorama: lo más producido del mes (los 4 que más costaron y «otros») ──
    const top = p.porProducto.slice(0, 4);
    const resto = p.porProducto.slice(4);
    const filas = resto.length > 0
        ? [...top, { productId: '', nombre: `Otros ${plural(resto.length, 'producto', 'productos')}`, costo: resto.reduce((s, x) => s + x.costo, 0), ordenes: 0 }]
        : top;
    const largos = proporciones(filas.map((f) => f.costo));
    const panorama = {
        titulo: 'Lo más producido del mes',
        barras: filas.map((f, i) => ({
            id: f.productId || 'otros',
            etiqueta: f.nombre,
            valor: Math.round(f.costo * 100) / 100,
            formato: 'dinero' as const,
            proporcion: largos[i]!,
            atenuada: f.productId === '',
            ruta: 'reportes/costos',
        })),
        nota: filas.length === 0 ? 'Todavía no se termina ninguna orden este mes.' : 'Por el costo de lo producido.',
        verTodo: { texto: 'Ver costos', ruta: 'reportes/costos' },
    };

    // ── Lo más reciente: las últimas órdenes ──
    const movimientos: MovimientoDePortada[] = p.recientes.slice(0, 5).map((o) => ({
        id: o.id,
        cuando: o.cuando,
        etiqueta: ETIQUETAS[o.estado],
        tono: o.estado === 'COMPLETED' ? 'entra' : o.estado === 'CANCELLED' ? 'sale' : 'neutro',
        texto: `${o.folio} · ${o.producto} · ${cantidad(o.cantidad)}`,
        importe: o.estado === 'COMPLETED' ? o.costo : null,
        ruta: 'ordenes',
    }));

    return {
        contexto,
        atencion: ordenarAvisos(avisos),
        cifras,
        panorama,
        reciente: { movimientos, verTodo: { texto: 'Ver órdenes', ruta: 'ordenes' } },
        accesos,
        primerosPasos: null,
        calculadaEn: ahora.toISOString(),
    };
}
