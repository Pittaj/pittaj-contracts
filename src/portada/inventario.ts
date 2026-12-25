/**
 * @fileoverview La portada de Inventario (plan-portadas, P4), a partir del tablero.
 *
 * **La excepción de PO-4.** El tablero de Inventario lo arma el escritorio sin internet, con el
 * espejo de `armarTablero` (`TableroDeInventario`, C#). La portada se arma con esta función en la
 * web y con su espejo `PortadaDeInventario` en el escritorio, con los mismos casos de prueba: si
 * cambias una frase aquí, cámbiala allá.
 *
 * @module Contracts/Portada
 */
import type { InventoryHomeResponse } from '../inventory/responses/InventoryAlertResponse.js';
import {
    ordenarAvisos,
    proporciones,
    variacion,
    type AvisoDePortada,
    type CifraDePortada,
    type MovimientoDePortada,
    type PortadaResponse,
    type TonoDeMovimiento,
} from './index.js';

/** Un movimiento del kárdex, como lo necesita «Lo más reciente». */
export interface MovimientoDeInventarioReciente {
    readonly id: string;
    /** ISO 8601. */
    readonly cuando: string;
    readonly direccion: 'IN' | 'OUT';
    /** `SALE`, `PURCHASE`, `TRANSFER`, `ADJUSTMENT`, `COUNT`, `MERMA`… */
    readonly origen: string;
    readonly producto: string;
    readonly bodega: string | null;
    readonly cantidad: number;
    /** Cantidad × costo del movimiento. */
    readonly valor: number;
}

const ETIQUETAS: Readonly<Record<string, string>> = {
    SALE: 'Venta',
    RETURN: 'Devolución',
    PURCHASE: 'Compra',
    PURCHASE_RETURN: 'Devolución a proveedor',
    TRANSFER: 'Traspaso',
    ADJUSTMENT: 'Ajuste',
    COUNT: 'Conteo',
    INITIAL: 'Inicial',
    MERMA: 'Merma',
    PRODUCTION: 'Producción',
};

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** «12» o «2.5»: la cantidad sin ceros de más. */
function cantidad(n: number): string {
    return new Intl.NumberFormat('es-MX', { maximumFractionDigits: 3 }).format(n);
}

export function armarPortadaDeInventario(
    t: InventoryHomeResponse,
    recientes: readonly MovimientoDeInventarioReciente[],
    ahora: Date = new Date(),
): PortadaResponse {
    const bodegas = t.byWarehouse.length;
    const contexto = `${plural(t.productsWithStock, 'producto', 'productos')} con existencia en ${plural(bodegas, 'bodega', 'bodegas')}`;

    const accesos = [
        { texto: 'Existencias', ruta: 'existencias' },
        { texto: 'Traspasos', ruta: 'traspasos' },
        { texto: 'Conteos físicos', ruta: 'conteos' },
        { texto: 'Kardex', ruta: 'reportes/kardex' },
    ];

    // PO-3 · Sin existencias ni movimientos no hay nada que medir: primeros pasos.
    if (t.productsWithStock === 0 && t.totalValue === 0 && recientes.length === 0) {
        return {
            contexto,
            atencion: [],
            cifras: [],
            panorama: null,
            reciente: null,
            accesos: [],
            primerosPasos: {
                texto: 'Inventario lleva lo que hay en cada bodega y cuánto vale. Para empezar:',
                pasos: [
                    { texto: 'Revisa tus bodegas', ruta: 'bodegas' },
                    { texto: 'Captura tu inventario inicial con un conteo', ruta: 'conteos' },
                    { texto: 'Pon mínimos y máximos para que te avise', ruta: 'configuracion/niveles-stock' },
                ],
            },
            calculadaEn: ahora.toISOString(),
        };
    }

    // ── Requiere atención: los cajones que piden algo ──
    const c = t.cajones;
    const avisos: AvisoDePortada[] = [];
    if (c.negative > 0) {
        avisos.push({
            id: 'negativos',
            gravedad: 'alta',
            texto: `${plural(c.negative, 'producto quedó', 'productos quedaron')} en negativo: se vendió o se sacó más de lo que había.`,
            // F2.4 · El negativo se reconcilia contando: lleva a Existencias ya filtrada, con «Contar estos».
            accion: { texto: 'Contarlos', ruta: 'existencias/negativos' },
        });
    }
    if (c.expiringSoon > 0) {
        avisos.push({
            id: 'caducidades',
            gravedad: 'alta',
            texto: `${plural(c.expiringSoon, 'lote caduca pronto o ya caducó', 'lotes caducan pronto o ya caducaron')}.`,
            accion: { texto: 'Ver caducidades', ruta: 'reportes/caducidades' },
        });
    }
    if (c.lowStock > 0) {
        avisos.push({
            id: 'bajo-minimo',
            gravedad: 'media',
            texto: `${plural(c.lowStock, 'producto está', 'productos están')} por debajo de su mínimo.`,
            accion: { texto: 'Ver alertas', ruta: 'alertas' },
        });
    }
    if (c.transfersToReceive > 0) {
        avisos.push({
            id: 'traspasos-por-recibir',
            gravedad: 'media',
            texto: `${plural(c.transfersToReceive, 'traspaso espera', 'traspasos esperan')} que alguien lo${c.transfersToReceive === 1 ? '' : 's'} reciba.`,
            accion: { texto: 'Recibir', ruta: 'traspasos' },
        });
    }
    if (c.countsOpen > 0) {
        avisos.push({
            id: 'conteos-abiertos',
            gravedad: 'media',
            texto: `${plural(c.countsOpen, 'conteo sigue abierto', 'conteos siguen abiertos')}: no ${c.countsOpen === 1 ? 'ajusta' : 'ajustan'} la existencia hasta cerrarse.`,
            accion: { texto: 'Ver conteos', ruta: 'conteos' },
        });
    }
    if (c.adjustmentsDraft > 0) {
        avisos.push({
            id: 'ajustes-borrador',
            gravedad: 'media',
            texto: `${plural(c.adjustmentsDraft, 'ajuste en borrador', 'ajustes en borrador')}: no cuentan hasta aplicarse.`,
            accion: { texto: 'Ver ajustes', ruta: 'ajustes' },
        });
    }

    // ── Cifras ──
    const hace30 = t.totalValue - t.totalValueDelta30d;
    const cifras: CifraDePortada[] = [
        {
            id: 'valor',
            valor: t.totalValue,
            formato: 'dinero',
            etiqueta: 'Valor del inventario',
            detalle: 'a costo promedio, contra hace 30 días',
            variacion: variacion(t.totalValue, hace30),
            subirEsBueno: true,
            enlace: { texto: 'Ver valuación', ruta: 'reportes/valuacion' },
        },
        {
            id: 'productos',
            valor: t.productsWithStock,
            formato: 'numero',
            etiqueta: 'Productos con existencia',
            detalle: c.transfersInTransit > 0 ? `${plural(c.transfersInTransit, 'traspaso', 'traspasos')} en camino` : `en ${plural(bodegas, 'bodega', 'bodegas')}`,
            variacion: null,
            subirEsBueno: true,
            enlace: { texto: 'Ver existencias', ruta: 'existencias' },
        },
        {
            id: 'merma',
            valor: t.shrinkage30d.value,
            formato: 'dinero',
            etiqueta: 'Merma (30 días)',
            detalle: t.shrinkage30d.pctOfCogs === null ? 'sin costo de venta con qué compararla' : `${t.shrinkage30d.pctOfCogs}% del costo de venta`,
            variacion: null,
            subirEsBueno: false,
            enlace: { texto: 'Ver merma', ruta: 'reportes/merma' },
        },
        {
            id: 'exactitud',
            valor: t.countAccuracy90d,
            formato: 'porcentaje',
            etiqueta: 'Exactitud de conteos',
            detalle: t.countAccuracy90d === null ? 'sin conteos en 90 días' : 'renglones que cuadraron, 90 días',
            variacion: null,
            subirEsBueno: true,
            enlace: { texto: 'Ver exactitud', ruta: 'reportes/exactitud-conteos' },
        },
    ];

    // ── Panorama: valor por bodega ──
    const largos = proporciones(t.byWarehouse.map((b) => b.value));
    const panorama = {
        titulo: 'Valor por bodega',
        barras: t.byWarehouse.map((b, i) => ({
            id: b.warehouseId,
            etiqueta: b.warehouseName,
            valor: b.value,
            formato: 'dinero' as const,
            proporcion: largos[i]!,
            atenuada: false,
            ruta: 'existencias',
        })),
        nota:
            t.turnover !== null && t.daysOfInventory !== null
                ? `Rota ${t.turnover} veces al año: lo que hay alcanza para ${t.daysOfInventory} días.`
                : null,
        verTodo: { texto: 'Ver existencias', ruta: 'existencias' },
    };

    // ── Lo más reciente ──
    const movimientos: MovimientoDePortada[] = recientes.slice(0, 5).map((m) => {
        const tono: TonoDeMovimiento = m.origen === 'TRANSFER' ? 'neutro' : m.direccion === 'IN' ? 'entra' : 'sale';
        const signo = m.direccion === 'IN' ? '+' : '−';
        return {
            id: m.id,
            cuando: m.cuando,
            etiqueta: ETIQUETAS[m.origen] ?? m.origen,
            tono,
            texto: [m.producto, `${signo}${cantidad(m.cantidad)}`, m.bodega].filter(Boolean).join(' · '),
            importe: m.direccion === 'IN' ? m.valor : -m.valor,
            ruta: 'movimientos',
        };
    });

    return {
        contexto,
        atencion: ordenarAvisos(avisos),
        cifras,
        panorama,
        reciente: { movimientos, verTodo: { texto: 'Ver movimientos', ruta: 'movimientos' } },
        accesos,
        primerosPasos: null,
        calculadaEn: ahora.toISOString(),
    };
}
