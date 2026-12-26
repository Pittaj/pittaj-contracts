import { describe, it, expect } from 'vitest';
import { armarCompraImpresa, nombreDeArchivoDeCompra } from '../../src/purchase/compraImpresa';

const base = {
    folio: 'C-12', fecha: '2026-12-20', negocio: 'Ferretería Sol', rfcDelNegocio: 'FSO010101AA1', proveedor: 'Cementos del Norte',
    renglones: [{ producto: 'Cemento', codigo: 'CEM-50', cantidad: 10, costo: 180, importe: 1800 }],
    subtotal: 1800, descuento: 0, impuestos: 288, total: 2088,
};

describe('Tanda E · la hoja impresa de la compra', () => {
    it('lleva proveedor, factura pendiente, costos y firma de quien recibe', () => {
        const d = armarCompraImpresa(base);
        expect(d.titulo).toBe('Compra');
        expect(d.subtituloDelNegocio).toBe('RFC FSO010101AA1');
        expect(d.datos.find((x) => x.etiqueta === 'Factura del proveedor')?.valor).toBe('Aún no llega');
        expect(d.columnas).toEqual(['Cantidad', 'Producto', 'Costo', 'Importe']);
        expect(d.renglones[0]).toEqual(['10', 'Cemento · CEM-50', '$180.00', '$1,800.00']);
        expect(d.totales.map((t) => t.etiqueta)).toEqual(['Subtotal', 'Impuestos', 'Total']);
        expect(d.firma?.linea).toBe('Recibí la mercancía');
        expect(d.nombreDelArchivo).toBe('Compra-C-12.pdf');
    });

    it('con CFDI, orden, retenciones y unidad de compra', () => {
        const d = armarCompraImpresa({
            ...base, facturaDelProveedor: 'A-77', uuid: 'AAAA-BBBB', folioDeLaOrden: 'OC-3', retenido: 120, descuento: 50,
            renglones: [{ ...base.renglones[0], cantidad: 2, unidad: 'Caja de 12' }],
        });
        const etiquetas = d.datos.map((x) => x.etiqueta);
        expect(etiquetas).toContain('Orden de compra');
        expect(etiquetas).toContain('Folio fiscal (UUID)');
        expect(d.renglones[0][0]).toBe('2 Caja de 12');
        expect(d.totales.map((t) => t.etiqueta)).toEqual(['Subtotal', 'Descuento', 'Impuestos', 'Retenido', 'Total']);
        expect(d.totales.find((t) => t.etiqueta === 'Retenido')?.valor).toBe('−$120.00');
    });

    it('el gasto no lleva firma y la cancelada lo dice primero', () => {
        const d = armarCompraImpresa({ ...base, esGasto: true, cancelada: { motivo: 'Duplicada' } });
        expect(d.titulo).toBe('Gasto');
        expect(d.firma).toBeNull();
        expect(d.leyendas[0]).toBe('COMPRA CANCELADA: Duplicada');
        expect(nombreDeArchivoDeCompra('C 12/b', true)).toBe('Gasto-C-12-b.pdf');
    });
});
