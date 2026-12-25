import { describe, it, expect } from 'vitest';
import { armarDocumentoDeVentaImpreso, nombreDeArchivoDeVenta } from '../../src/sales-order/constants/impreso';

const base = {
    folio: 'COT-12', fecha: '2026-12-20', negocio: 'Ferretería Sol', cliente: 'Constructora Norte',
    renglones: [{ producto: 'Cemento', codigo: 'CEM-50', cantidad: 10, precio: 200, importe: 2320 }],
    subtotal: 2000, descuento: 0, impuestos: 320, total: 2320,
};

describe('V8 · formatos de impresión de Ventas', () => {
    it('la cotización dice hasta cuándo valen los precios y no lleva firma', () => {
        const d = armarDocumentoDeVentaImpreso({ ...base, tipo: 'COTIZACION', vigencia: '2026-12-30' });
        expect(d.titulo).toBe('Cotización');
        expect(d.datos.map((x) => x.etiqueta)).toContain('Vigente hasta');
        expect(d.leyendas.join(' ')).toContain('vigentes hasta');
        expect(d.firma).toBeNull();
        expect(d.renglones[0]).toEqual(['10', 'Cemento · CEM-50', '$200.00', '$2,320.00']);
        expect(d.nombreDelArchivo).toBe('Cotizacion-COT-12.pdf');
    });

    it('el pedido resta el anticipo y dice cuánto falta', () => {
        const d = armarDocumentoDeVentaImpreso({ ...base, tipo: 'PEDIDO', folio: 'PED-3', anticipo: 500 });
        expect(d.totales.map((t) => t.etiqueta)).toEqual(['Subtotal', 'Impuestos', 'Total', 'Anticipo recibido', 'Por pagar']);
        expect(d.totales.at(-1)?.valor).toBe('$1,820.00');
    });

    it('la remisión se firma y dice de qué pedido sale', () => {
        const d = armarDocumentoDeVentaImpreso({ ...base, tipo: 'REMISION', folio: 'REM-7', folioDelPedido: null });
        expect(d.firma?.linea).toBe('Recibí de conformidad');
        expect(d.datos.find((x) => x.etiqueta === 'Pedido')?.valor).toBe('Sin pedido');
        expect(d.leyendas.join(' ')).toContain('No es un comprobante fiscal');
    });

    it('el nombre del archivo no lleva espacios ni acentos', () => {
        expect(nombreDeArchivoDeVenta('REMISION', 'REM 7/2')).toBe('Remision-REM-7-2.pdf');
    });
});
