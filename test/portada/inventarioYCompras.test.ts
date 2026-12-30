import { describe, expect, it } from 'vitest';
import type { InventoryHomeResponse } from '../../src/inventory/responses/InventoryAlertResponse';
import type { ComprasOverviewResponse } from '../../src/purchase/responses/ComprasOverviewResponse';
import { armarPortadaDeCompras, armarPortadaDeInventario } from '../../src/portada';

/**
 * Los mismos casos viven en `PortadaDeInventarioYComprasTests` del escritorio: si cambias una frase o
 * un número aquí, cámbialo allá.
 */
const ahora = new Date('2026-11-29T20:00:00Z');

const tablero: InventoryHomeResponse = {
    asOf: '2026-11-29',
    totalValue: 412300,
    totalValueDelta30d: 12300,
    productsWithStock: 845,
    cajones: { lowStock: 14, negative: 3, expiringSoon: 2, transfersInTransit: 1, transfersToReceive: 2, countsOpen: 1, adjustmentsDraft: 0, reservationsExpiring: 0 },
    countAccuracy90d: 96.4,
    shrinkage30d: { value: 3120, pctOfCogs: 1.2 },
    turnover: 8.5,
    daysOfInventory: 43,
    byWarehouse: [
        { warehouseId: 'b1', warehouseName: 'Bodega Centro', value: 300000, products: 800 },
        { warehouseId: 'b2', warehouseName: 'Tienda Norte', value: 112300, products: 400 },
    ],
};

describe('portada de Inventario', () => {
    it('avisa lo urgente primero: negativos y caducidades', () => {
        const p = armarPortadaDeInventario(tablero, [], ahora);
        expect(p.atencion.map((a) => [a.id, a.gravedad])).toEqual([
            ['negativos', 'alta'], ['caducidades', 'alta'], ['bajo-minimo', 'media'], ['traspasos-por-recibir', 'media'], ['conteos-abiertos', 'media'],
        ]);
        expect(p.atencion[0]!.texto).toBe('3 productos quedaron en negativo: se vendió o se sacó más de lo que había.');
        expect(p.atencion[1]!.texto).toBe('2 lotes caducan pronto o ya caducaron.');
        expect(p.atencion[3]!.texto).toBe('2 traspasos esperan que alguien los reciba.');
        expect(p.atencion[4]!.texto).toBe('1 conteo sigue abierto: no ajusta la existencia hasta cerrarse.');
    });

    it('cifras: valor (contra hace 30 días), productos, merma y exactitud', () => {
        const p = armarPortadaDeInventario(tablero, [], ahora);
        expect(p.cifras.map((c) => [c.id, c.valor, c.variacion])).toEqual([
            ['valor', 412300, 3], ['productos', 845, null], ['merma', 3120, null], ['exactitud', 96.4, null],
        ]);
        expect(p.cifras[1]!.detalle).toBe('1 traspaso en camino');
        expect(p.cifras[2]!.detalle).toBe('1.2% del costo de venta');
        expect(p.contexto).toBe('845 productos con existencia en 2 bodegas');
    });

    it('sin conteos, la exactitud no se inventa: valor nulo', () => {
        const c = armarPortadaDeInventario({ ...tablero, countAccuracy90d: null }, [], ahora).cifras[3]!;
        expect([c.valor, c.detalle]).toEqual([null, 'sin conteos en 90 días']);
    });

    it('panorama por bodega con la rotación en la nota', () => {
        const pan = armarPortadaDeInventario(tablero, [], ahora).panorama!;
        expect(pan.barras.map((b) => b.etiqueta)).toEqual(['Bodega Centro', 'Tienda Norte']);
        expect(pan.barras[1]!.proporcion).toBeCloseTo(0.3743, 4);
        expect(pan.nota).toBe('Rota 8.5 veces al año: lo que hay alcanza para 43 días.');
    });

    it('lo reciente: etiqueta por origen, signo en la cantidad y en el importe', () => {
        const m = armarPortadaDeInventario(tablero, [
            { id: 'm1', cuando: '2026-11-29T19:00:00Z', direccion: 'OUT', origen: 'SALE', producto: 'Coca-Cola 600 ml', bodega: 'Bodega Centro', cantidad: 12, valor: 168 },
            { id: 'm2', cuando: '2026-11-29T18:00:00Z', direccion: 'IN', origen: 'TRANSFER', producto: 'Queso Oaxaca', bodega: 'Tienda Norte', cantidad: 2.5, valor: 300 },
        ], ahora).reciente!.movimientos;
        expect(m.map((x) => [x.etiqueta, x.tono, x.texto, x.importe])).toEqual([
            ['Venta', 'sale', 'Coca-Cola 600 ml · −12 · Bodega Centro', -168],
            ['Traspaso', 'neutro', 'Queso Oaxaca · +2.5 · Tienda Norte', 300],
        ]);
    });

    it('sin nada todavía: primeros pasos', () => {
        const vacio = { ...tablero, totalValue: 0, totalValueDelta30d: 0, productsWithStock: 0, byWarehouse: [] };
        expect(armarPortadaDeInventario(vacio, [], ahora).primerosPasos!.pasos.map((x) => x.ruta)).toEqual(['bodegas', 'conteos', 'configuracion/niveles-stock']);
    });
});

const panorama: ComprasOverviewResponse = {
    desde: '2026-11-01', hasta: '2026-11-29',
    comprado: { total: 184200, compras: 37, promedio: 4978.38, totalPrevio: 170000, variacion: 8.35 },
    comprometido: { total: 42000, borradores: 3, entregasParciales: 1 },
    proveedores: 12,
    concentracion: [
        { supplierId: 's1', supplierName: 'Grupo Bimbo', total: 48210, porcentaje: 26.2 },
        { supplierId: 's2', supplierName: 'Sabritas', total: 34180, porcentaje: 18.6 },
        { supplierId: '', supplierName: 'Otros 10', total: 101810, porcentaje: 55.2 },
    ],
    cambiosDePrecio: [
        { productId: 'p1', productName: 'Coca-Cola 600 ml', supplierId: 's3', supplierName: 'Coca-Cola FEMSA', costoAnterior: 12, costoActual: 13.5, variacion: 12.5, fecha: '2026-11-28T17:00:00Z' },
    ],
    atencion: {
        recibidoSinFactura: { compras: 2, ivaEnRiesgo: 1840 },
        bajoMinimo: { productos: 14, criticos: 3, importeSugerido: 9200 },
        borradores: { compras: 3, importe: 42000, diasDelMasViejo: 9 },
        entregasParciales: { entregas: 1, renglones: 4 },
        peticiones: null, cotizaciones: null, proveedores: 12, comprasDelMes: 37, porPagarPronto: null, vencido: null,
    },
    ultimaCompra: '2026-11-28T17:00:00Z',
};

describe('portada de Compras', () => {
    it('los avisos salen de evaluarAtencion, en su orden, ya escritos', () => {
        const p = armarPortadaDeCompras(panorama, 11, 2026, ahora);
        expect(p.atencion.map((a) => [a.id, a.gravedad])).toEqual([
            ['recibido_sin_factura', 'alta'], ['bajo_minimo', 'alta'], ['borradores_detenidos', 'alta'], ['entregas_parciales', 'media'],
        ]);
        expect(p.atencion[0]!.texto).toBe('2 compras recibidas sin factura: el IVA ($1,840.00) no se puede acreditar hasta que lleguen.');
        expect(p.atencion[1]!.texto).toBe('14 productos bajo mínimo: 3 se acaban antes de que llegue el pedido.');
        expect(p.atencion[2]!.texto).toBe('3 compras en borrador no han entrado al inventario — la más vieja lleva 9 días.');
        expect(p.atencion[3]!.texto).toBe('1 entrega llegó a medias: falta mercancía de 4 renglones.');
    });

    it('cifras: comprado, comprometido, compras y proveedores', () => {
        const p = armarPortadaDeCompras(panorama, 11, 2026, ahora);
        expect(p.contexto).toBe('Noviembre 2026 · 37 compras recibidas en el mes');
        expect(p.cifras.map((c) => [c.id, c.valor, c.variacion])).toEqual([
            ['comprado', 184200, 8], ['comprometido', 42000, null], ['compras', 37, null], ['proveedores', 12, null],
        ]);
        expect(p.cifras[1]!.detalle).toBe('3 borradores · 1 entrega a medias');
        expect(p.cifras[3]!.detalle).toBe('el que más pesa este mes: Grupo Bimbo, 26%');
    });

    it('panorama: «otros» atenuado; lo reciente: lo que cambió de precio', () => {
        const p = armarPortadaDeCompras(panorama, 11, 2026, ahora);
        expect(p.panorama!.barras.map((b) => [b.id, b.atenuada])).toEqual([['s1', false], ['s2', false], ['otros', true]]);
        expect(p.reciente!.movimientos.map((m) => [m.etiqueta, m.tono, m.texto, m.importe])).toEqual([
            ['Subió 13%', 'sale', 'Coca-Cola 600 ml · Coca-Cola FEMSA', 13.5],
        ]);
    });

    it('T2 de P-011 · lo reciente mezcla las compras que llegaron con los cambios de precio, lo nuevo arriba', () => {
        const recientes = [{ purchaseId: 'c1', folio: 'C-00001', supplierName: 'Truper', total: 3894.7, fecha: '2026-11-29T19:59:00Z' }];
        const p = armarPortadaDeCompras({ ...panorama, recientes }, 11, 2026, ahora);
        expect(p.reciente!.movimientos[0]).toMatchObject({ etiqueta: 'Compra', tono: 'sale', texto: 'C-00001 · Truper', importe: -3894.7, ruta: 'ordenes/c1' });
        expect(p.reciente!.movimientos).toHaveLength(2);
    });

    it('C3d · con órdenes: las atrasadas avisan primero y «por llegar» va en lo comprometido', () => {
        const p = armarPortadaDeCompras({ ...panorama, ordenes: { porLlegar: 3, atrasadas: 2 } }, 11, 2026, ahora);
        expect(p.atencion[0]).toMatchObject({ id: 'ordenes_atrasadas', gravedad: 'alta', accion: { ruta: 'ordenes-de-compra' } });
        expect(p.atencion[0]!.texto).toMatch(/^2 órdenes de compra atrasadas/);
        const comprometido = p.cifras.find((c) => c.id === 'comprometido')!;
        expect(comprometido.detalle).toMatch(/^3 órdenes por llegar/);
        expect(comprometido.enlace?.ruta).toBe('ordenes-de-compra');
        expect(p.accesos.map((a) => a.ruta)).toContain('ordenes-de-compra');
    });

    it('C3d · sin órdenes en el panorama (escritorio hasta C4): ni aviso ni acceso a órdenes', () => {
        const p = armarPortadaDeCompras(panorama, 11, 2026, ahora);
        expect(p.atencion.some((a) => a.id === 'ordenes_atrasadas')).toBe(false);
        expect(p.accesos.map((a) => a.ruta)).not.toContain('ordenes-de-compra');
        expect(p.accesos.find((a) => a.ruta === 'ordenes')?.texto).toBe('Compras');
    });

    it('sin proveedores: primeros pasos', () => {
        const p = armarPortadaDeCompras({ ...panorama, atencion: { ...panorama.atencion, proveedores: 0 } }, 11, 2026, ahora);
        expect(p.primerosPasos!.pasos.map((x) => x.ruta)).toEqual(['proveedores', 'productos', 'ordenes']);
    });
});
