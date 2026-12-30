/**
 * @fileoverview La portada de Compras (plan-portadas, P4), a partir del panorama.
 *
 * **La excepción de PO-4.** El panorama de Compras lo calcula el escritorio sin internet
 * (`GetPurchaseOverviewHandler`, C#) y la nube con `GET /api/purchases/overview`. Qué pide atención
 * y en qué orden ya lo decidían `evaluarAtencion` y `ordenarAtencion`; aquí se agregan **las
 * frases**, que antes vivían dos veces —en JSX y en XAML— y por eso podían diferir. El escritorio
 * tiene el espejo `PortadaDeCompras` con los mismos casos de prueba.
 *
 * @module Contracts/Portada
 */
import type { ComprasOverviewResponse } from '../purchase/responses/ComprasOverviewResponse.js';
import { evaluarAtencion, ordenarAtencion, type AlertaDeCompras } from '../purchase/comprasAtencion.js';
import {
    dinero,
    proporciones,
    MAXIMO_DE_AVISOS,
    type AvisoDePortada,
    type CifraDePortada,
    type MovimientoDePortada,
    type PortadaResponse,
} from './index.js';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const hace = (dias: number | null, de = 'la más vieja') => (dias ? ` — ${de} lleva ${plural(dias, 'día', 'días')}` : '');

/** La frase y el destino de cada alerta. Las de pago llegan nulas hasta que exista Cuentas por pagar. */
export function redactarAlertaDeCompras(a: AlertaDeCompras): AvisoDePortada | null {
    const n = a.cantidad;
    const gravedad = a.severidad === 'CRITICA' ? 'alta' : 'media';
    const aviso = (texto: string, accion: string, ruta: string): AvisoDePortada => ({
        id: a.tipo.toLowerCase(),
        gravedad,
        texto,
        accion: { texto: accion, ruta },
    });
    switch (a.tipo) {
        case 'RECIBIDO_SIN_FACTURA':
            return aviso(
                `${plural(n, 'compra recibida', 'compras recibidas')} sin factura: el IVA${a.importe !== null ? ` (${dinero(a.importe)})` : ''} no se puede acreditar hasta que llegue${n === 1 ? '' : 'n'}.`,
                'Ver en el buzón',
                'buzon-cfdi',
            );
        case 'BAJO_MINIMO':
            return aviso(
                `${plural(n, 'producto bajo mínimo', 'productos bajo mínimo')}${a.matiz ? `: ${a.matiz} se acaba${a.matiz === 1 ? '' : 'n'} antes de que llegue el pedido` : ''}.`,
                'Ver qué resurtir',
                'reabastecimiento',
            );
        case 'BORRADORES_DETENIDOS':
            return aviso(
                `${plural(n, 'compra en borrador', 'compras en borrador')} no ${n === 1 ? 'ha' : 'han'} entrado al inventario${hace(a.dias)}.`,
                'Ver compras',
                'ordenes',
            );
        case 'POR_PAGAR_PRONTO':
            return aviso(
                `${a.importe !== null ? dinero(a.importe) : ''} por pagar esta semana — ${plural(n, 'factura', 'facturas')}${a.dias === 0 ? ', una vence hoy' : a.dias === 1 ? ', una vence mañana' : ''}.`,
                'Cuentas por pagar',
                'pagos/cxp',
            );
        case 'VENCIDO':
            return aviso(`${plural(n, 'factura vencida', 'facturas vencidas')}${hace(a.dias)}.`, 'Cuentas por pagar', 'pagos/cxp');
        case 'ENTREGAS_PARCIALES':
            return aviso(
                `${plural(n, 'entrega llegó', 'entregas llegaron')} a medias${a.matiz ? `: falta mercancía de ${plural(a.matiz, 'renglón', 'renglones')}` : ''}.`,
                'Ver recepciones',
                'recepciones',
            );
        case 'FACTURADO_SIN_RECIBIR':
            return aviso(
                `${plural(n, 'compra te cobra', 'compras te cobran')}${a.importe !== null ? ` ${dinero(a.importe)}` : ''} de mercancía que no ha llegado: espérala o pide nota de crédito.`,
                'Ver compras',
                'ordenes',
            );
        case 'PETICIONES_SIN_ATENDER':
            return aviso(
                `${plural(n, 'solicitud de sucursal', 'solicitudes de sucursal')} sin atender${hace(a.dias)}${a.matiz ? `; ${a.matiz} se resuelve${a.matiz === 1 ? '' : 'n'} con traspaso` : ''}.`,
                'Ver solicitudes',
                'solicitudes',
            );
        case 'COTIZACIONES_SIN_RESPUESTA':
            return aviso(
                `${plural(n, 'cotización espera', 'cotizaciones esperan')} respuesta${a.matiz ? `: ${a.matiz} ya ${a.matiz === 1 ? 'venció' : 'vencieron'}` : ''}.`,
                'Ver cotizaciones',
                'cotizaciones',
            );
        // «Sin proveedores» es el primer paso, y «sin compras este mes» no pide nada: no son avisos.
        default:
            return null;
    }
}

/**
 * @param mes 1–12 del periodo que cubre el panorama (el mes en curso).
 */
export function armarPortadaDeCompras(o: ComprasOverviewResponse, mes: number, anio: number, ahora: Date = new Date()): PortadaResponse {
    const contexto = `${capital(MESES[mes - 1]!)} ${anio} · ${plural(o.comprado.compras, 'compra recibida', 'compras recibidas')} en el mes`;

    if ((o.atencion.proveedores ?? 1) === 0) {
        return {
            contexto,
            atencion: [],
            cifras: [],
            panorama: null,
            reciente: null,
            accesos: [],
            primerosPasos: {
                texto: 'Compras lleva lo que le pides a tus proveedores, lo que llega y lo que cuesta. Para empezar:',
                pasos: [
                    { texto: 'Da de alta tu primer proveedor', ruta: 'proveedores' },
                    { texto: 'Revisa tus productos y su costo', ruta: 'productos' },
                    { texto: 'Registra tu primera compra', ruta: 'ordenes' },
                ],
            },
            calculadaEn: ahora.toISOString(),
        };
    }

    // plan-orden-de-compra-aparte C3d · Una orden atrasada es mercancía que el mostrador espera y no
    // llegó: va primero, porque es lo único de la lista que se arregla con una llamada al proveedor.
    const atrasadas = o.ordenes?.atrasadas ?? 0;
    const avisoDeOrdenes: AvisoDePortada[] =
        atrasadas > 0
            ? [{
                  id: 'ordenes_atrasadas',
                  gravedad: 'alta',
                  texto: `${plural(atrasadas, 'orden de compra atrasada', 'órdenes de compra atrasadas')}: ya pasó la fecha que prometió el proveedor y la mercancía no ha llegado.`,
                  accion: { texto: 'Ver órdenes', ruta: 'ordenes-de-compra' },
              }]
            : [];
    const avisos = [
        ...avisoDeOrdenes,
        ...ordenarAtencion(evaluarAtencion(o.atencion))
            .map(redactarAlertaDeCompras)
            .filter((a): a is AvisoDePortada => a !== null),
    ].slice(0, MAXIMO_DE_AVISOS);

    const principal = o.concentracion.find((c) => c.supplierId !== '');
    const cifras: CifraDePortada[] = [
        {
            id: 'comprado',
            valor: o.comprado.total,
            formato: 'dinero',
            etiqueta: 'Comprado del mes',
            detalle: 'recibido, contra los mismos días antes',
            variacion: o.comprado.variacion === null ? null : Math.round(o.comprado.variacion),
            subirEsBueno: false,
            enlace: { texto: 'Ver compras por periodo', ruta: 'reportes/por-periodo' },
        },
        {
            id: 'comprometido',
            valor: o.comprometido.total,
            formato: 'dinero',
            etiqueta: 'Comprometido sin recibir',
            detalle: [
                o.ordenes && o.ordenes.porLlegar > 0 ? `${plural(o.ordenes.porLlegar, 'orden', 'órdenes')} por llegar` : null,
                o.comprometido.borradores > 0 ? plural(o.comprometido.borradores, 'borrador', 'borradores') : null,
                o.comprometido.entregasParciales > 0 ? plural(o.comprometido.entregasParciales, 'entrega a medias', 'entregas a medias') : null,
            ].filter(Boolean).join(' · ') || 'nada pendiente de llegar',
            variacion: null,
            subirEsBueno: false,
            enlace: o.ordenes ? { texto: 'Ver órdenes de compra', ruta: 'ordenes-de-compra' } : { texto: 'Ver compras', ruta: 'ordenes' },
        },
        {
            id: 'compras',
            valor: o.comprado.compras,
            formato: 'numero',
            etiqueta: 'Compras recibidas',
            detalle: o.comprado.compras > 0 ? `de ${dinero(o.comprado.promedio)} en promedio` : 'ninguna este mes',
            variacion: null,
            subirEsBueno: true,
            enlace: { texto: 'Ver recepciones', ruta: 'recepciones' },
        },
        {
            id: 'proveedores',
            valor: o.proveedores,
            formato: 'numero',
            // Los dados de alta, no solo los de este mes: es lo que cuentan los dos panoramas.
            etiqueta: 'Proveedores',
            detalle: principal ? `el que más pesa este mes: ${principal.supplierName}, ${Math.round(principal.porcentaje)}%` : 'sin compras este mes',
            variacion: null,
            subirEsBueno: true,
            enlace: { texto: 'Ver por proveedor', ruta: 'reportes/por-proveedor' },
        },
    ];

    // ── Panorama: en quién se te va el dinero ──
    const largos = proporciones(o.concentracion.map((c) => c.total));
    const barras = o.concentracion.map((c, i) => ({
        id: c.supplierId || 'otros',
        etiqueta: c.supplierName,
        valor: c.total,
        formato: 'dinero' as const,
        proporcion: largos[i]!,
        atenuada: c.supplierId === '',
        ruta: 'reportes/por-proveedor',
    }));

    // ── Lo más reciente: las compras que llegaron y lo que cambió de precio, lo más nuevo arriba ──
    const compras: MovimientoDePortada[] = (o.recientes ?? []).map((c) => ({
        id: `compra-${c.purchaseId}`,
        cuando: c.fecha,
        etiqueta: 'Compra',
        tono: 'sale',
        texto: c.supplierName ? `${c.folio} · ${c.supplierName}` : c.folio,
        importe: -c.total,
        ruta: `ordenes/${c.purchaseId}`,
    }));
    const precios: MovimientoDePortada[] = o.cambiosDePrecio.slice(0, 5).map((p) => ({
        id: `${p.productId}-${p.supplierId}`,
        cuando: p.fecha,
        etiqueta: p.variacion >= 0 ? `Subió ${Math.round(p.variacion)}%` : `Bajó ${Math.round(-p.variacion)}%`,
        // Que suba un costo es dinero que sale.
        tono: p.variacion >= 0 ? 'sale' : 'entra',
        texto: `${p.productName} · ${p.supplierName}`,
        importe: p.costoActual,
        ruta: 'reportes/por-producto',
    }));
    const movimientos = [...compras, ...precios].sort((a, b) => b.cuando.localeCompare(a.cuando)).slice(0, 5);

    return {
        contexto,
        atencion: avisos,
        cifras,
        panorama: {
            titulo: 'En quién se te va el dinero',
            barras,
            nota: null,
            verTodo: { texto: 'Ver por proveedor', ruta: 'reportes/por-proveedor' },
        },
        reciente: { movimientos, verTodo: { texto: 'Ver compras por producto', ruta: 'reportes/por-producto' } },
        accesos: [
            { texto: 'Reabastecimiento', ruta: 'reabastecimiento' },
            // C3a · `ordenes` es «Compras»; la orden vive en `ordenes-de-compra` (si la función está apagada,
            // el acceso cae por la visibilidad del módulo, como los demás).
            ...(o.ordenes ? [{ texto: 'Órdenes de compra', ruta: 'ordenes-de-compra' }] : []),
            { texto: 'Compras', ruta: 'ordenes' },
            { texto: 'Recepciones', ruta: 'recepciones' },
            { texto: 'Buzón de CFDI', ruta: 'buzon-cfdi' },
        ],
        primerosPasos: null,
        calculadaEn: ahora.toISOString(),
    };
}
