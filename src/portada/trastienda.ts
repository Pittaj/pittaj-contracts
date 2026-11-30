/**
 * @fileoverview La portada de Trastienda (plan-portadas, P5): lo que pasó hoy en las cajas.
 *
 * **La excepción de PO-4.** El escritorio vende sin internet, así que el día de Trastienda se arma
 * con lo que hay en cada punta: la nube lo junta con SQL (`GET /api/pos-tickets/portada`) y el
 * escritorio con su base local. Las dos llaman a esta regla —el escritorio a su espejo
 * `PortadaDeTrastienda`, con los mismos casos de prueba—: si cambias una frase aquí, cámbiala allá.
 *
 * Las fechas llegan **ya en la hora de México** (`AAAA-MM-DD`): decidir qué es «hoy» es trabajo de
 * quien junta los datos, no de la regla.
 *
 * @module Contracts/Portada
 */
import {
    dinero,
    ordenarAvisos,
    proporciones,
    variacion,
    type AvisoDePortada,
    type CifraDePortada,
    type MovimientoDePortada,
    type PortadaResponse,
} from './index.js';

/** Lo vendido en una sucursal hoy. */
export interface VentasDeSucursal {
    readonly locationId: string;
    readonly nombre: string;
    readonly total: number;
    readonly tickets: number;
}

/** Un turno de caja que no se ha cerrado. */
export interface TurnoAbierto {
    readonly id: string;
    readonly cajero: string;
    readonly sucursal: string | null;
    /** El día (hora de México) en que se abrió. */
    readonly abiertoEl: string;
}

/** Un corte de caja (Z), de los últimos. */
export interface CorteReciente {
    readonly id: string;
    /** ISO 8601: cuándo cerró el turno. */
    readonly cuando: string;
    readonly cajero: string;
    readonly sucursal: string | null;
    /** Lo contado. */
    readonly contado: number;
    /** Contado − esperado: negativo es faltante. */
    readonly diferencia: number;
    /** El día (hora de México) del corte. */
    readonly dia: string;
}

export interface DiaDeTrastienda {
    /** Hoy, en la hora de México. */
    readonly fecha: string;
    /** ¿Hay al menos un ticket cobrado, de cualquier día? Sin ninguno van los primeros pasos. */
    readonly hayVentas: boolean;
    readonly hoy: { readonly total: number; readonly tickets: number };
    /** El mismo día de la semana pasada, hasta la misma hora; null si no hay con qué comparar. */
    readonly semanaPasada: { readonly total: number; readonly tickets: number } | null;
    readonly porSucursal: readonly VentasDeSucursal[];
    readonly turnosAbiertos: readonly TurnoAbierto[];
    /** Cortes enviados a revisión que nadie ha aprobado ni rechazado. */
    readonly cortesPorRevisar: number;
    /** Los últimos cortes, del más nuevo al más viejo. */
    readonly cortesRecientes: readonly CorteReciente[];
}

/** Desde cuánto una diferencia de corte pide que alguien la mire. */
export const DIFERENCIA_QUE_IMPORTA = 1;

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function armarPortadaDeTrastienda(d: DiaDeTrastienda, ahora: Date = new Date()): PortadaResponse {
    const turnos = d.turnosAbiertos.length;
    const contexto =
        turnos > 0 ? `Hoy · ${plural(turnos, 'turno abierto', 'turnos abiertos')}` : 'Hoy · ninguna caja abierta';

    // PO-3 · Sin una sola venta no hay nada que medir.
    if (!d.hayVentas) {
        return {
            contexto,
            atencion: [],
            cifras: [],
            panorama: null,
            reciente: null,
            accesos: [],
            primerosPasos: {
                texto: 'Trastienda es donde ves lo que pasa en tus cajas: ventas, turnos y cortes. Para empezar:',
                pasos: [
                    { texto: 'Da de alta tus cajas registradoras', ruta: 'cajas' },
                    { texto: 'Revisa tus productos y sus precios', ruta: 'productos' },
                    { texto: 'Abre la caja en el escritorio y haz tu primera venta', ruta: 'sesiones' },
                ],
            },
            calculadaEn: ahora.toISOString(),
        };
    }

    // ── Requiere atención ──
    const avisos: AvisoDePortada[] = [];
    const olvidados = d.turnosAbiertos.filter((t) => t.abiertoEl < d.fecha);
    if (olvidados.length > 0) {
        const uno = olvidados.length === 1 ? olvidados[0]! : null;
        avisos.push({
            id: 'turnos-sin-cerrar',
            gravedad: 'alta',
            texto: uno
                ? `El turno de ${uno.cajero}${uno.sucursal ? ` en ${uno.sucursal}` : ''} sigue abierto desde otro día: lo que se venda se suma a ese corte.`
                : `${olvidados.length} turnos siguen abiertos desde otro día: lo que se venda se suma a esos cortes.`,
            accion: { texto: 'Ver turnos', ruta: 'sesiones' },
        });
    }
    const conDiferencia = d.cortesRecientes.filter((c) => c.dia === d.fecha && Math.abs(c.diferencia) >= DIFERENCIA_QUE_IMPORTA);
    if (conDiferencia.length > 0) {
        const faltante = conDiferencia.filter((c) => c.diferencia < 0).reduce((s, c) => s + c.diferencia, 0);
        const uno = conDiferencia.length === 1 ? conDiferencia[0]! : null;
        avisos.push({
            id: 'cortes-con-diferencia',
            gravedad: faltante < 0 ? 'alta' : 'media',
            texto: uno
                ? `El corte de ${uno.cajero} ${uno.diferencia < 0 ? `salió corto por ${dinero(-uno.diferencia)}` : `sobró ${dinero(uno.diferencia)}`}.`
                : `${conDiferencia.length} cortes de hoy no cuadraron${faltante < 0 ? `: faltan ${dinero(-faltante)} en total` : ''}.`,
            accion: { texto: 'Ver cortes', ruta: 'cierres' },
        });
    }
    if (d.cortesPorRevisar > 0) {
        avisos.push({
            id: 'cortes-por-revisar',
            gravedad: 'media',
            texto: `${plural(d.cortesPorRevisar, 'corte espera', 'cortes esperan')} que alguien lo${d.cortesPorRevisar === 1 ? '' : 's'} revise.`,
            accion: { texto: 'Revisar cortes', ruta: 'cierres' },
        });
    }

    // ── Cifras ──
    const promedio = d.hoy.tickets > 0 ? Math.round((d.hoy.total / d.hoy.tickets) * 100) / 100 : 0;
    const promedioAntes =
        d.semanaPasada && d.semanaPasada.tickets > 0 ? d.semanaPasada.total / d.semanaPasada.tickets : 0;
    const sucursalesConVenta = d.porSucursal.filter((s) => s.tickets > 0).length;
    const cifras: CifraDePortada[] = [
        {
            id: 'vendido',
            valor: d.hoy.total,
            formato: 'dinero',
            etiqueta: 'Vendido hoy',
            detalle: d.semanaPasada ? 'contra el mismo día de la semana pasada' : 'tickets cobrados',
            variacion: d.semanaPasada ? variacion(d.hoy.total, d.semanaPasada.total) : null,
            subirEsBueno: true,
            enlace: { texto: 'Ver resultado del día', ruta: 'reportes/resultado' },
        },
        {
            id: 'tickets',
            valor: d.hoy.tickets,
            formato: 'numero',
            etiqueta: 'Tickets',
            detalle: d.porSucursal.length > 1 ? `en ${plural(sucursalesConVenta, 'sucursal', 'sucursales')}` : 'cobrados hoy',
            variacion: d.semanaPasada ? variacion(d.hoy.tickets, d.semanaPasada.tickets) : null,
            subirEsBueno: true,
            enlace: { texto: 'Ver tickets', ruta: 'tickets' },
        },
        {
            id: 'promedio',
            valor: d.hoy.tickets > 0 ? promedio : null,
            formato: 'dinero',
            etiqueta: 'Ticket promedio',
            detalle: d.hoy.tickets > 0 ? 'lo que deja cada venta' : 'sin ventas hoy',
            variacion: d.hoy.tickets > 0 && promedioAntes > 0 ? variacion(promedio, promedioAntes) : null,
            subirEsBueno: true,
            enlace: { texto: 'Ver reportes', ruta: 'reportes' },
        },
        {
            id: 'turnos',
            valor: turnos,
            formato: 'numero',
            etiqueta: 'Turnos abiertos',
            detalle:
                turnos === 0
                    ? 'ninguna caja abierta'
                    : olvidados.length > 0
                      ? `${plural(olvidados.length, 'viene', 'vienen')} de otro día`
                      : 'abiertos hoy',
            variacion: null,
            subirEsBueno: true,
            enlace: { texto: 'Ver turnos', ruta: 'sesiones' },
        },
    ];

    // ── Panorama: ventas de hoy por sucursal ──
    const largos = proporciones(d.porSucursal.map((s) => s.total));
    const panorama = {
        titulo: 'Ventas de hoy por sucursal',
        barras: d.porSucursal.map((s, i) => ({
            id: s.locationId,
            etiqueta: s.nombre,
            valor: s.total,
            formato: 'dinero' as const,
            proporcion: largos[i]!,
            atenuada: s.tickets === 0,
            ruta: 'tickets',
        })),
        nota: d.hoy.tickets === 0 ? 'Hoy todavía no se cobra nada.' : null,
        verTodo: { texto: 'Ver resultado del día', ruta: 'reportes/resultado' },
    };

    // ── Lo más reciente: los últimos cortes ──
    const movimientos: MovimientoDePortada[] = d.cortesRecientes.slice(0, 5).map((c) => {
        const cuadra = Math.abs(c.diferencia) < DIFERENCIA_QUE_IMPORTA;
        return {
            id: c.id,
            cuando: c.cuando,
            etiqueta: cuadra ? 'Corte' : c.diferencia < 0 ? 'Corte corto' : 'Corte con sobrante',
            tono: cuadra ? 'neutro' : c.diferencia < 0 ? 'sale' : 'entra',
            texto: [c.cajero, c.sucursal, cuadra ? null : `${c.diferencia < 0 ? '−' : '+'}${dinero(Math.abs(c.diferencia))}`]
                .filter(Boolean)
                .join(' · '),
            importe: c.contado,
            ruta: 'cierres',
        };
    });

    return {
        contexto,
        atencion: ordenarAvisos(avisos),
        cifras,
        panorama,
        reciente: { movimientos, verTodo: { texto: 'Ver cortes', ruta: 'cierres' } },
        accesos: [
            { texto: 'Tickets', ruta: 'tickets' },
            { texto: 'Turnos de caja', ruta: 'sesiones' },
            { texto: 'Resultado del día', ruta: 'reportes/resultado' },
            { texto: 'Apartados', ruta: 'apartados' },
        ],
        primerosPasos: null,
        calculadaEn: ahora.toISOString(),
    };
}
