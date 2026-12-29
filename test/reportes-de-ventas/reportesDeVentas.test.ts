/**
 * Los cuatro reportes de Ventas (paridad P2). Los casos son los del escritorio: si cambia una regla
 * aquí, cambia en `Pittaj.Application/Reports/Queries` y en `PeriodMath.cs`.
 */
import { describe, expect, it } from 'vitest';
import {
    FACTURAS_SIN_CAJA,
    armarVentasPorCajaYCajero,
    armarVentasPorCliente,
    agruparPorImpuesto,
    armarVentasPorPeriodo,
    armarVentasPorProducto,
    diasDelReporte,
    nombreDeLaCaja,
    nombreDelCajero,
    periodoAnterior,
    PUBLICO_EN_GENERAL,
    variacionPorcentual,
} from '../../src/reportes-de-ventas/index.js';

const cero = { tickets: 0, bruto: 0, descuento: 0, impuesto: 0, neto: 0 };

describe('periodoAnterior', () => {
    it('un mes entero se compara con el mes anterior entero, aunque tengan distintos días', () => {
        expect(periodoAnterior('2026-03-01', '2026-03-31')).toEqual({ desde: '2026-02-01', hasta: '2026-02-28' });
        expect(periodoAnterior('2026-01-01', '2026-01-31')).toEqual({ desde: '2025-12-01', hasta: '2025-12-31' });
    });

    it('otro rango se compara con los mismos días justo antes', () => {
        expect(periodoAnterior('2026-12-24', '2026-12-24')).toEqual({ desde: '2026-12-23', hasta: '2026-12-23' });
        expect(periodoAnterior('2026-12-01', '2026-12-24')).toEqual({ desde: '2026-11-07', hasta: '2026-11-30' });
    });
});

describe('variacionPorcentual', () => {
    it('no inventa un porcentaje cuando antes no se vendió nada', () => {
        expect(variacionPorcentual(500, 0)).toBeNull();
    });

    it('redondea a un decimal', () => {
        expect(variacionPorcentual(150, 120)).toBe(25);
        expect(variacionPorcentual(100, 300)).toBe(-66.7);
    });
});

describe('armarVentasPorPeriodo', () => {
    it('saca el ticket promedio, la variación y ordena', () => {
        const r = armarVentasPorPeriodo({
            desde: '2026-12-01',
            hasta: '2026-12-02',
            actual: { tickets: 4, bruto: 1100, descuento: 100, impuesto: 160, neto: 1160 },
            anterior: { tickets: 2, bruto: 1000, descuento: 0, impuesto: 0, neto: 1000 },
            porDia: [
                { dia: '2026-12-02', tickets: 1, total: 160 },
                { dia: '2026-12-01', tickets: 3, total: 1000 },
            ],
            porMetodo: [
                { metodo: 'Tarjeta', pagos: 1, total: 160 },
                { metodo: 'Efectivo', pagos: 3, total: 1000 },
            ],
            porSucursal: [{ sucursal: null, tickets: 4, total: 1160 }],
        });
        expect(r.actual.ticketPromedio).toBe(290);
        expect(r.variacion).toBe(16);
        expect(r.anteriorDesde).toBe('2026-11-29');
        expect(r.porDia.map((d) => d.dia)).toEqual(['2026-12-01', '2026-12-02']);
        expect(r.porMetodo[0]!.metodo).toBe('Efectivo');
        expect(r.porSucursal[0]!.sucursal).toBe('—');
    });

    it('un periodo vacío también se compara', () => {
        const r = armarVentasPorPeriodo({
            desde: '2026-12-01', hasta: '2026-12-31', actual: cero,
            anterior: { ...cero, tickets: 3, neto: 40_000 }, porDia: [], porMetodo: [], porSucursal: [],
        });
        expect(r.actual.ticketPromedio).toBe(0);
        expect(r.variacion).toBe(-100);
    });
});

describe('agruparPorImpuesto', () => {
    it('junta por tasa en por ciento, de menor a mayor, como el escritorio', () => {
        const r = agruparPorImpuesto([
            { tasa: 0.16, base: 100, impuesto: 16 },
            { tasa: 0, base: 50, impuesto: 0 },
            { tasa: 0.1600001, base: 200.004, impuesto: 32.001 },
            { tasa: 0.08, base: 10, impuesto: 0.8 },
        ]);
        expect(r).toEqual([
            { tasa: 0, base: 50, impuesto: 0 },
            { tasa: 8, base: 10, impuesto: 0.8 },
            { tasa: 16, base: 300, impuesto: 48 },
        ]);
    });

    it('sin renglones, vacío', () => {
        expect(agruparPorImpuesto([])).toEqual([]);
    });
});

describe('armarVentasPorCliente', () => {
    it('la venta sin cliente es Público en general y la participación sale del neto', () => {
        const r = armarVentasPorCliente({
            desde: '2026-12-01',
            hasta: '2026-12-31',
            filas: [
                { clienteId: null, nombre: null, tickets: 3, total: 300 },
                { clienteId: 'c1', nombre: 'Abarrotes Lupita', tickets: 1, total: 700 },
                { clienteId: 'c2', nombre: null, tickets: 1, total: 0 },
            ],
        });
        expect(r.filas.map((f) => f.cliente)).toEqual(['Abarrotes Lupita', PUBLICO_EN_GENERAL, 'Cliente']);
        expect(r.filas[0]!.participacion).toBe(70);
        expect(r.filas[1]!.ticketPromedio).toBe(100);
        expect(r.ticketPromedio).toBe(200);
        expect(r.clientes).toBe(3);
    });
});

describe('armarVentasPorProducto', () => {
    it('utilidad y margen sobre el ingreso sin impuesto; sin costo no hay margen inventado', () => {
        const r = armarVentasPorProducto({
            desde: '2026-12-01',
            hasta: '2026-12-31',
            filas: [
                { productoId: 'a', nombre: 'Café', codigo: 'CAF', cantidad: 10, importe: 116, ingreso: 100, costo: 40 },
                { productoId: 'b', nombre: 'Pan', codigo: null, cantidad: 3, importe: 300, ingreso: 300, costo: 0 },
            ],
        });
        expect(r.filas[0]!.producto).toBe('Pan');
        expect(r.filas[1]!.margen).toBe(60);
        expect(r.filas[0]!.tieneCosto).toBe(false);
        // El pan, sin costo, no entra a la utilidad ni al margen del total: no se sabe cuánto deja.
        expect(r.ingreso).toBe(400);
        expect(r.ingresoConCosto).toBe(100);
        expect(r.utilidad).toBe(60);
        expect(r.margen).toBe(60);
        expect(r.sinCosto).toBe(1);
        expect(r.hayCostos).toBe(true);
    });

    it('sin ningún costo, la utilidad y el margen del total son cero y todos quedan fuera', () => {
        const r = armarVentasPorProducto({
            desde: '2026-12-01',
            hasta: '2026-12-31',
            filas: [{ productoId: 'b', nombre: 'Pan', codigo: null, cantidad: 3, importe: 300, ingreso: 300, costo: 0 }],
        });
        expect(r.hayCostos).toBe(false);
        expect(r.utilidad).toBe(0);
        expect(r.margen).toBe(0);
        expect(r.sinCosto).toBe(1);
    });
});

describe('armarVentasPorCajaYCajero', () => {
    it('nombra la caja como el escritorio', () => {
        expect(nombreDeLaCaja('r1', 'Caja 1', null)).toBe('Caja 1');
        expect(nombreDeLaCaja('r1', null, null)).toBe('Caja sin nombre');
        expect(nombreDeLaCaja(null, null, null)).toBe('Sin caja identificada');
        expect(nombreDeLaCaja(null, null, 'MOSTRADOR')).toBe('Sin caja identificada (MOSTRADOR)');
        expect(nombreDeLaCaja(null, null, '3f2504e0-4f89-11d3-9a0c-0305e82c3301')).toBe('Sin caja identificada (equipo 2C3301)');
    });

    it('nombra al cajero como el escritorio', () => {
        expect(nombreDelCajero('Ana', 'u1')).toBe('Ana');
        expect(nombreDelCajero(null, null)).toBe('Sin operador');
        expect(nombreDelCajero(null, 'abcdef123456')).toBe('Operador 123456');
    });

    it('junta las sucursales de una caja y saca totales', () => {
        const r = armarVentasPorCajaYCajero({
            desde: '2026-12-01',
            hasta: '2026-12-31',
            porCaja: [
                { registerId: 'r1', registerName: 'Caja 1', deviceId: null, sucursales: ['Centro', 'Centro'], tickets: 2, total: 200 },
                { registerId: null, registerName: null, deviceId: '', sucursales: ['Norte', 'Centro'], tickets: 1, total: 500 },
            ],
            porCajero: [{ userId: 'u1', userName: 'Ana', tickets: 3, total: 700, primera: null, ultima: null }],
        });
        expect(r.porCaja[0]!.sucursal).toBe('Norte, Centro');
        expect(r.porCaja[1]!.sucursal).toBe('Centro');
        expect(r.porCaja[1]!.ticketPromedio).toBe(100);
        expect(r.neto).toBe(700);
        expect(r.tickets).toBe(3);
    });
});

describe('diasDelReporte', () => {
    it('sin fechas, el mes en curso hasta hoy', () => {
        expect(diasDelReporte(undefined, undefined, '2026-12-24')).toEqual({ desde: '2026-12-01', hasta: '2026-12-24' });
    });

    it('rechaza fechas mal escritas, imposibles o al revés', () => {
        expect(diasDelReporte('2026-2-1', '2026-02-10', '2026-12-24')).toBeNull();
        expect(diasDelReporte('2026-02-30', '2026-03-01', '2026-12-24')).toBeNull();
        expect(diasDelReporte('2026-03-10', '2026-03-01', '2026-12-24')).toBeNull();
        expect(diasDelReporte('2026-03-01', '2026-03-01', '2026-12-24')).toEqual({ desde: '2026-03-01', hasta: '2026-03-01' });
    });
});

describe('las ventas sin caja en «por caja»', () => {
    it('salen en su propio renglón, aunque no traigan caja ni equipo', () => {
        const r = armarVentasPorCajaYCajero({
            desde: '2026-12-01',
            hasta: '2026-12-31',
            porCaja: [
                { registerId: null, registerName: null, deviceId: null, sucursales: ['Centro'], tickets: 2, total: 100 },
                { registerId: null, registerName: null, deviceId: null, sinCaja: true, sucursales: ['Centro'], tickets: 4, total: 900 },
            ],
            porCajero: [],
        });
        expect(r.porCaja.map((f) => f.caja)).toEqual([FACTURAS_SIN_CAJA, 'Sin caja identificada']);
        expect(r.neto).toBe(1000);
        expect(r.tickets).toBe(6);
    });
});
