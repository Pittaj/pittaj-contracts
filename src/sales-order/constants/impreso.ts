/**
 * @fileoverview V8 de plan-ventas-completa · Los formatos de impresión de Ventas.
 *
 * La cotización, el pedido y la remisión para firmar salen de aquí ya armados: qué títulos, qué
 * columnas, qué totales y qué leyendas. La web los dibuja con jsPDF y el escritorio con QuestPDF
 * (`DocumentoDeVentaImpreso.cs` es su espejo), así que la hoja que recibe el cliente es la misma
 * venga de donde venga. Aquí no se dibuja nada: solo se decide qué dice la hoja.
 *
 * La nube no genera PDF: cuando se manda por correo, la punta que lo manda lo adjunta.
 */
import { mostrarFecha } from '../../shared/fechas.js';

export type TipoDeDocumentoDeVenta = 'COTIZACION' | 'PEDIDO' | 'REMISION';

export interface RenglonParaImprimir {
    readonly producto: string;
    readonly codigo: string | null;
    readonly cantidad: number;
    readonly precio: number;
    readonly importe: number;
}

export interface DatosParaImprimir {
    readonly tipo: TipoDeDocumentoDeVenta;
    readonly folio: string;
    /** Fecha civil (AAAA-MM-DD) o ISO. */
    readonly fecha: string;
    readonly negocio: string;
    readonly rfcDelNegocio?: string | null;
    readonly sucursal?: string | null;
    readonly cliente: string;
    readonly rfcDelCliente?: string | null;
    readonly direccionDeEntrega?: string | null;
    /** Solo la cotización: hasta cuándo valen los precios. */
    readonly vigencia?: string | null;
    /** Solo la remisión: el pedido que surte (null si va suelta). */
    readonly folioDelPedido?: string | null;
    readonly renglones: ReadonlyArray<RenglonParaImprimir>;
    readonly subtotal: number;
    readonly descuento: number;
    readonly impuestos: number;
    readonly total: number;
    /** Lo que el cliente ya dejó a cuenta del pedido. */
    readonly anticipo?: number;
    readonly nota?: string | null;
    readonly moneda?: string;
}

export interface ParDelImpreso {
    readonly etiqueta: string;
    readonly valor: string;
}

export interface TotalDelImpreso extends ParDelImpreso {
    readonly fuerte?: boolean;
}

export interface DocumentoImpreso {
    readonly titulo: string;
    readonly folio: string;
    readonly negocio: string;
    readonly subtituloDelNegocio: string | null;
    readonly datos: ReadonlyArray<ParDelImpreso>;
    readonly columnas: ReadonlyArray<string>;
    /** Qué columnas van alineadas a la derecha (las de números). */
    readonly alDerecha: ReadonlyArray<boolean>;
    readonly renglones: ReadonlyArray<ReadonlyArray<string>>;
    readonly totales: ReadonlyArray<TotalDelImpreso>;
    readonly leyendas: ReadonlyArray<string>;
    /** La remisión se imprime para que la firme quien recibe. */
    readonly firma: { readonly linea: string; readonly pie: string } | null;
    readonly nombreDelArchivo: string;
}

const TITULOS: Record<TipoDeDocumentoDeVenta, string> = {
    COTIZACION: 'Cotización',
    PEDIDO: 'Pedido',
    REMISION: 'Remisión',
};

function dinero(n: number, moneda: string): string {
    return n.toLocaleString('es-MX', { style: 'currency', currency: moneda, minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function cantidad(n: number): string {
    return n.toLocaleString('es-MX', { maximumFractionDigits: 3 });
}

/** «Cotizacion-COT-12.pdf»: sin acentos ni espacios, que todos los correos lo acepten. */
export function nombreDeArchivoDeVenta(tipo: TipoDeDocumentoDeVenta, folio: string): string {
    const base = TITULOS[tipo].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const limpio = folio.replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'sin-folio';
    return `${base}-${limpio}.pdf`;
}

export function armarDocumentoDeVentaImpreso(d: DatosParaImprimir): DocumentoImpreso {
    const moneda = d.moneda || 'MXN';
    const $ = (n: number) => dinero(n, moneda);

    const datos: ParDelImpreso[] = [
        { etiqueta: 'Cliente', valor: d.cliente },
    ];
    if (d.rfcDelCliente) datos.push({ etiqueta: 'RFC', valor: d.rfcDelCliente });
    datos.push({ etiqueta: 'Fecha', valor: mostrarFecha(d.fecha, 'larga') });
    if (d.tipo === 'COTIZACION' && d.vigencia) datos.push({ etiqueta: 'Vigente hasta', valor: mostrarFecha(d.vigencia, 'larga') });
    if (d.tipo === 'REMISION') datos.push({ etiqueta: 'Pedido', valor: d.folioDelPedido || 'Sin pedido' });
    if (d.direccionDeEntrega) datos.push({ etiqueta: 'Entregar en', valor: d.direccionDeEntrega });
    if (d.sucursal) datos.push({ etiqueta: 'Sucursal', valor: d.sucursal });

    const totales: TotalDelImpreso[] = [{ etiqueta: 'Subtotal', valor: $(d.subtotal) }];
    if (d.descuento > 0.005) totales.push({ etiqueta: 'Descuento', valor: `−${$(d.descuento)}` });
    totales.push({ etiqueta: 'Impuestos', valor: $(d.impuestos) });
    totales.push({ etiqueta: 'Total', valor: $(d.total), fuerte: true });
    const anticipo = d.anticipo ?? 0;
    if (d.tipo === 'PEDIDO' && anticipo > 0.005) {
        totales.push({ etiqueta: 'Anticipo recibido', valor: `−${$(anticipo)}` });
        totales.push({ etiqueta: 'Por pagar', valor: $(Math.max(0, d.total - anticipo)), fuerte: true });
    }

    const leyendas: string[] = [];
    if (d.nota?.trim()) leyendas.push(d.nota.trim());
    if (d.tipo === 'COTIZACION') {
        leyendas.push(d.vigencia
            ? `Precios vigentes hasta el ${mostrarFecha(d.vigencia, 'larga')}, sujetos a existencias.`
            : 'Precios sujetos a cambio y a existencias.');
    }
    if (d.tipo === 'REMISION') leyendas.push('Este documento ampara la entrega de la mercancía. No es un comprobante fiscal.');
    else leyendas.push('Este documento no es un comprobante fiscal.');

    return {
        titulo: TITULOS[d.tipo],
        folio: d.folio,
        negocio: d.negocio,
        subtituloDelNegocio: d.rfcDelNegocio ? `RFC ${d.rfcDelNegocio}` : null,
        datos,
        columnas: ['Cantidad', 'Producto', 'Precio', 'Importe'],
        alDerecha: [true, false, true, true],
        renglones: d.renglones.map((r) => [
            cantidad(r.cantidad),
            r.codigo ? `${r.producto} · ${r.codigo}` : r.producto,
            $(r.precio),
            $(r.importe),
        ]),
        totales,
        leyendas,
        firma: d.tipo === 'REMISION' ? { linea: 'Recibí de conformidad', pie: 'Nombre, firma y fecha' } : null,
        nombreDelArchivo: nombreDeArchivoDeVenta(d.tipo, d.folio),
    };
}
