import { describe, expect, it } from 'vitest';
import { armarPortadaDeTrastienda, type DiaDeTrastienda } from '../../src/portada';

/**
 * Los mismos casos viven en `PortadaDeTrastiendaTests` del escritorio: si cambias una frase o un
 * número aquí, cámbialo allá.
 */
const ahora = new Date('2026-11-30T20:00:00Z');

const dia: DiaDeTrastienda = {
    fecha: '2026-11-30',
    hayVentas: true,
    hoy: { total: 18640, tickets: 142 },
    semanaPasada: { total: 16000, tickets: 130 },
    porSucursal: [
        { locationId: 's1', nombre: 'Centro', total: 12640, tickets: 98 },
        { locationId: 's2', nombre: 'Norte', total: 6000, tickets: 44 },
        { locationId: 's3', nombre: 'Bodega', total: 0, tickets: 0 },
    ],
    turnosAbiertos: [
        { id: 't1', cajero: 'Ana', sucursal: 'Centro', abiertoEl: '2026-11-30' },
        { id: 't2', cajero: 'Luis', sucursal: 'Norte', abiertoEl: '2026-11-29' },
    ],
    cortesPorRevisar: 2,
    cortesRecientes: [
        { id: 'c1', cuando: '2026-11-30T15:00:00Z', cajero: 'Marta', sucursal: 'Centro', contado: 5400, diferencia: -120, dia: '2026-11-30' },
        { id: 'c2', cuando: '2026-11-29T23:00:00Z', cajero: 'Ana', sucursal: 'Centro', contado: 7300, diferencia: 0, dia: '2026-11-29' },
    ],
};

describe('portada de Trastienda', () => {
    it('avisa el turno olvidado, el corte corto y los cortes por revisar, en ese orden', () => {
        const p = armarPortadaDeTrastienda(dia, ahora);
        expect(p.contexto).toBe('Hoy · 2 turnos abiertos');
        expect(p.atencion.map((a) => a.id)).toEqual(['turnos-sin-cerrar', 'cortes-con-diferencia', 'cortes-por-revisar']);
        expect(p.atencion[0]!.texto).toBe('El turno de Luis en Norte sigue abierto desde otro día: lo que se venda se suma a ese corte.');
        expect(p.atencion[1]!.texto).toBe('El corte de Marta salió corto por $120.00.');
        expect(p.atencion[1]!.gravedad).toBe('alta');
        expect(p.atencion[2]!.texto).toBe('2 cortes esperan que alguien los revise.');
    });

    it('las cuatro cifras comparan contra el mismo día de la semana pasada', () => {
        const p = armarPortadaDeTrastienda(dia, ahora);
        expect(p.cifras.map((c) => [c.id, c.valor, c.variacion])).toEqual([
            ['vendido', 18640, 17],
            ['tickets', 142, 9],
            ['promedio', 131.27, 7],
            ['turnos', 2, null],
        ]);
        expect(p.cifras[1]!.detalle).toBe('en 2 sucursales');
        expect(p.cifras[3]!.detalle).toBe('1 viene de otro día');
    });

    it('el panorama son las sucursales, la que no vendió atenuada; lo reciente, los cortes', () => {
        const p = armarPortadaDeTrastienda(dia, ahora);
        expect(p.panorama!.barras.map((b) => [b.etiqueta, b.atenuada])).toEqual([
            ['Centro', false],
            ['Norte', false],
            ['Bodega', true],
        ]);
        expect(p.reciente!.movimientos.map((m) => [m.etiqueta, m.tono, m.texto, m.importe])).toEqual([
            ['Corte corto', 'sale', 'Marta · Centro · −$120.00', 5400],
            ['Corte', 'neutro', 'Ana · Centro', 7300],
        ]);
    });

    it('sin comparación ni ventas hoy no inventa variaciones ni promedio', () => {
        const p = armarPortadaDeTrastienda(
            { ...dia, hoy: { total: 0, tickets: 0 }, semanaPasada: null, turnosAbiertos: [], cortesPorRevisar: 0, cortesRecientes: [] },
            ahora,
        );
        expect(p.contexto).toBe('Hoy · ninguna caja abierta');
        expect(p.atencion).toEqual([]);
        expect(p.cifras.map((c) => c.variacion)).toEqual([null, null, null, null]);
        expect(p.cifras[2]!.valor).toBeNull();
        expect(p.panorama!.nota).toBe('Hoy todavía no se cobra nada.');
    });

    it('varios cortes con diferencia se suman en un aviso; un sobrante solo es media', () => {
        const cortes = [
            { id: 'a', cuando: '2026-11-30T15:00:00Z', cajero: 'Ana', sucursal: null, contado: 100, diferencia: -50, dia: '2026-11-30' },
            { id: 'b', cuando: '2026-11-30T16:00:00Z', cajero: 'Luis', sucursal: null, contado: 100, diferencia: -30.5, dia: '2026-11-30' },
        ];
        const p = armarPortadaDeTrastienda({ ...dia, cortesRecientes: cortes }, ahora);
        expect(p.atencion.find((a) => a.id === 'cortes-con-diferencia')!.texto).toBe('2 cortes de hoy no cuadraron: faltan $80.50 en total.');
        const s = armarPortadaDeTrastienda({ ...dia, cortesRecientes: [{ ...cortes[0]!, diferencia: 20 }] }, ahora);
        const aviso = s.atencion.find((a) => a.id === 'cortes-con-diferencia')!;
        expect([aviso.texto, aviso.gravedad]).toEqual(['El corte de Ana sobró $20.00.', 'media']);
    });

    it('antes de la primera venta, primeros pasos (PO-3)', () => {
        const p = armarPortadaDeTrastienda({ ...dia, hayVentas: false }, ahora);
        expect(p.cifras).toEqual([]);
        expect(p.primerosPasos!.pasos.map((x) => x.ruta)).toEqual(['cajas', 'productos', 'sesiones']);
    });
});
