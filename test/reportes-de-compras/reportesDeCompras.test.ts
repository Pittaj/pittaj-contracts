/**
 * Los tres reportes de Compras (paridad P3). Los casos son los del escritorio: si cambia una regla
 * aquí, cambia en `PurchaseReportQueries.cs`.
 */
import { describe, expect, it } from 'vitest';
import {
    armarComprasPorPeriodo,
    armarComprasPorProducto,
    armarComprasPorProveedor,
    nombreDeLaNaturaleza,
} from '../../src/reportes-de-compras/index.js';

const cero = { compras: 0, subtotal: 0, descuento: 0, impuesto: 0, total: 0 };

describe('armarComprasPorPeriodo', () => {
    it('promedio, variación contra el mes anterior, meses y naturalezas', () => {
        const r = armarComprasPorPeriodo({
            desde: '2026-03-01',
            hasta: '2026-03-31',
            actual: { compras: 3, subtotal: 1000, descuento: 0, impuesto: 160, total: 1160 },
            anterior: { compras: 1, subtotal: 1000, descuento: 0, impuesto: 0, total: 1000 },
            porDia: [
                { dia: '2026-03-20', compras: 1, total: 160 },
                { dia: '2026-03-02', compras: 2, total: 1000 },
            ],
            porNaturaleza: [
                { kind: 'EXPENSE', compras: 1, total: 160 },
                { kind: 'INVENTORY', compras: 2, total: 1000 },
            ],
        });
        expect(r.anteriorDesde).toBe('2026-02-01');
        expect(r.actual.promedio).toBe(386.67);
        expect(r.variacion).toBe(16);
        expect(r.porDia.map((d) => d.dia)).toEqual(['2026-03-02', '2026-03-20']);
        expect(r.porMes).toEqual([{ mes: '2026-03', compras: 3, total: 1160 }]);
        expect(r.porNaturaleza.map((n) => n.naturaleza)).toEqual(['Inventario', 'Gasto']);
    });

    it('«no compramos nada» también se compara', () => {
        const r = armarComprasPorPeriodo({
            desde: '2026-03-01', hasta: '2026-03-31', actual: cero,
            anterior: { ...cero, compras: 2, total: 80_000 }, porDia: [], porNaturaleza: [],
        });
        expect(r.variacion).toBe(-100);
        expect(r.actual.promedio).toBe(0);
    });

    it('un tipo nuevo sale con su clave, no escondido en Inventario', () => {
        expect(nombreDeLaNaturaleza('FIXED_ASSET')).toBe('Activo fijo');
        expect(nombreDeLaNaturaleza('SERVICIO')).toBe('SERVICIO');
    });
});

describe('armarComprasPorProveedor', () => {
    it('participación y promedio, del que más al que menos', () => {
        const r = armarComprasPorProveedor({
            desde: '2026-03-01',
            hasta: '2026-03-31',
            filas: [
                { proveedorId: 'a', nombre: 'Abarrotera', rfc: null, compras: 1, total: 250, ultima: '2026-03-02' },
                { proveedorId: 'b', nombre: 'Lácteos del Norte', rfc: 'LNO010101AAA', compras: 3, total: 750, ultima: '2026-03-28' },
            ],
        });
        expect(r.filas.map((f) => f.proveedor)).toEqual(['Lácteos del Norte', 'Abarrotera']);
        expect(r.filas[0]).toMatchObject({ promedio: 250, participacion: 75 });
        expect(r.filas[1]!.rfc).toBe('');
        expect(r).toMatchObject({ proveedores: 2, compras: 4, total: 1000 });
    });
});

describe('armarComprasPorProducto', () => {
    it('costo unitario en unidad base y renglones libres aparte', () => {
        const r = armarComprasPorProducto({
            desde: '2026-03-01',
            hasta: '2026-03-31',
            productos: [
                { productoId: 'h', nombre: 'Harina', codigo: 'HAR', cantidad: 60, costo: 600, total: 600, compras: 2 },
                { productoId: 'l', nombre: 'Leche', codigo: null, cantidad: 3, costo: 100, total: 116, compras: 1 },
            ],
            libres: [{ descripcion: '  ', renglones: 1, costo: 50, total: 58 }],
        });
        expect(r.filas[0]).toMatchObject({ producto: 'Harina', costoUnitario: 10 });
        expect(r.filas[1]!.costoUnitario).toBe(33.3333);
        expect(r.libres[0]!.descripcion).toBe('Sin descripción');
        expect(r).toMatchObject({ cantidad: 63, costo: 700, total: 716, totalLibres: 58 });
    });
});
