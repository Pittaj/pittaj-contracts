/**
 * @fileoverview Tanda E de la auditoría de pantallas · La hoja impresa de la compra.
 *
 * La ficha de la compra «imprimía» con `window.print()` en la web (la pantalla entera, con menús y
 * botones) y en el escritorio no imprimía nada. Ahora las dos puntas arman la misma hoja aquí y la
 * dibujan con el mismo dibujante que la cotización, el pedido y la remisión (jsPDF en la web,
 * QuestPDF en el escritorio): es el mismo {@link DocumentoImpreso}. `CompraImpresa.cs` es el espejo.
 *
 * Lleva espacio para firmar «Recibí la mercancía»: la hoja sirve para que la firme quien recibe en
 * la bodega. No es un comprobante fiscal: el fiscal es el CFDI del proveedor.
 */
import { mostrarFecha } from '../shared/fechas.js';
import type { DocumentoImpreso, ParDelImpreso, TotalDelImpreso } from '../sales-order/constants/impreso.js';

export interface RenglonDeCompraParaImprimir {
    readonly producto: string;
    readonly codigo: string | null;
    readonly cantidad: number;
    /** La unidad de compra («Caja de 12»), si no es la base. */
    readonly unidad?: string | null;
    readonly costo: number;
    readonly importe: number;
}

export interface DatosDeCompraParaImprimir {
    /** Un gasto (renglones de concepto) se titula «Gasto». */
    readonly esGasto?: boolean;
    readonly folio: string;
    /** Fecha civil (AAAA-MM-DD) o ISO. */
    readonly fecha: string;
    readonly negocio: string;
    readonly rfcDelNegocio?: string | null;
    readonly proveedor: string;
    readonly rfcDelProveedor?: string | null;
    readonly bodega?: string | null;
    /** Serie y folio del CFDI del proveedor, si ya llegó. */
    readonly facturaDelProveedor?: string | null;
    readonly uuid?: string | null;
    readonly folioDeLaOrden?: string | null;
    /** Fecha civil en que vence el pago (compra a crédito). */
    readonly vence?: string | null;
    readonly renglones: ReadonlyArray<RenglonDeCompraParaImprimir>;
    readonly subtotal: number;
    readonly descuento: number;
    readonly impuestos: number;
    readonly impuestosLocales?: number;
    /** ISR, IVA y locales retenidos: restan al total. */
    readonly retenido?: number;
    readonly total: number;
    readonly moneda?: string;
    readonly nota?: string | null;
    /** Si se canceló, el motivo (la hoja lo dice arriba de todo). */
    readonly cancelada?: { readonly motivo: string | null } | null;
}

function dinero(n: number, moneda: string): string {
    return n.toLocaleString('es-MX', { style: 'currency', currency: moneda, minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function cantidad(n: number): string {
    return n.toLocaleString('es-MX', { maximumFractionDigits: 3 });
}

/** «Compra-C-12.pdf»: sin acentos ni espacios, que todos los correos lo acepten. */
export function nombreDeArchivoDeCompra(folio: string, esGasto = false): string {
    const limpio = folio.replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'sin-folio';
    return `${esGasto ? 'Gasto' : 'Compra'}-${limpio}.pdf`;
}

export function armarCompraImpresa(d: DatosDeCompraParaImprimir): DocumentoImpreso {
    const moneda = d.moneda || 'MXN';
    const $ = (n: number) => dinero(n, moneda);

    const datos: ParDelImpreso[] = [{ etiqueta: 'Proveedor', valor: d.proveedor }];
    if (d.rfcDelProveedor) datos.push({ etiqueta: 'RFC', valor: d.rfcDelProveedor });
    datos.push({ etiqueta: 'Fecha', valor: mostrarFecha(d.fecha, 'larga') });
    if (d.folioDeLaOrden) datos.push({ etiqueta: 'Orden de compra', valor: d.folioDeLaOrden });
    datos.push({ etiqueta: 'Factura del proveedor', valor: d.facturaDelProveedor || (d.uuid ? 'Sin folio' : 'Aún no llega') });
    if (d.uuid) datos.push({ etiqueta: 'Folio fiscal (UUID)', valor: d.uuid });
    if (d.vence) datos.push({ etiqueta: 'Vence', valor: mostrarFecha(d.vence, 'larga') });
    if (d.bodega) datos.push({ etiqueta: 'Bodega', valor: d.bodega });

    const totales: TotalDelImpreso[] = [{ etiqueta: 'Subtotal', valor: $(d.subtotal) }];
    if (d.descuento > 0.005) totales.push({ etiqueta: 'Descuento', valor: `−${$(d.descuento)}` });
    totales.push({ etiqueta: 'Impuestos', valor: $(d.impuestos) });
    if ((d.impuestosLocales ?? 0) > 0.005) totales.push({ etiqueta: 'Impuestos locales', valor: $(d.impuestosLocales!) });
    if ((d.retenido ?? 0) > 0.005) totales.push({ etiqueta: 'Retenido', valor: `−${$(d.retenido!)}` });
    totales.push({ etiqueta: 'Total', valor: $(d.total), fuerte: true });

    const leyendas: string[] = [];
    if (d.cancelada) leyendas.push(`COMPRA CANCELADA${d.cancelada.motivo?.trim() ? `: ${d.cancelada.motivo.trim()}` : '.'}`);
    if (d.nota?.trim()) leyendas.push(d.nota.trim());
    leyendas.push('Documento interno: no es un comprobante fiscal. El comprobante es el CFDI del proveedor.');

    return {
        titulo: d.esGasto ? 'Gasto' : 'Compra',
        folio: d.folio,
        negocio: d.negocio,
        subtituloDelNegocio: d.rfcDelNegocio ? `RFC ${d.rfcDelNegocio}` : null,
        datos,
        columnas: ['Cantidad', 'Producto', 'Costo', 'Importe'],
        alDerecha: [true, false, true, true],
        renglones: d.renglones.map((r) => [
            r.unidad ? `${cantidad(r.cantidad)} ${r.unidad}` : cantidad(r.cantidad),
            r.codigo ? `${r.producto} · ${r.codigo}` : r.producto,
            $(r.costo),
            $(r.importe),
        ]),
        totales,
        leyendas,
        firma: d.esGasto ? null : { linea: 'Recibí la mercancía', pie: 'Nombre, firma y fecha' },
        nombreDelArchivo: nombreDeArchivoDeCompra(d.folio, d.esGasto),
    };
}
