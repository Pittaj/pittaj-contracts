import { describe, expect, it } from 'vitest';
import { armarPortadaDeProduccion, type PanoramaDeProduccion } from '../../src/portada';

/**
 * Los mismos casos viven en `PortadaDeProduccionTests` del escritorio: si cambias una frase o un
 * número aquí, cámbialo allá.
 */
const ahora = new Date('2026-12-01T20:00:00Z');

const panorama: PanoramaDeProduccion = {
    mes: 12,
    anio: 2026,
    hayProduccion: true,
    recetasActivas: 6,
    delMes: { ordenes: 24, costo: 18450.5, producido: 912, planeado: 1000 },
    deHoy: { ordenes: 3, costo: 2100 },
    pendientes: { borradores: 2, liberadas: 1, diasDeLaMasVieja: 4 },
    porProducto: [
        { productId: 'p1', nombre: 'Bolillo', costo: 6200, ordenes: 8 },
        { productId: 'p2', nombre: 'Concha', costo: 4100, ordenes: 6 },
        { productId: 'p3', nombre: 'Pastel de chocolate', costo: 3900.5, ordenes: 3 },
        { productId: 'p4', nombre: 'Dona', costo: 2000, ordenes: 4 },
        { productId: 'p5', nombre: 'Cuernito', costo: 1500, ordenes: 2 },
        { productId: 'p6', nombre: 'Polvorón', costo: 750, ordenes: 1 },
    ],
    recientes: [
        { id: 'o1', folio: 'OP-0102', producto: 'Bolillo', estado: 'COMPLETED', cantidad: 240, costo: 720, cuando: '2026-12-01T18:00:00Z' },
        { id: 'o2', folio: 'OP-0103', producto: 'Concha', estado: 'RELEASED', cantidad: 120, costo: 0, cuando: '2026-11-27T15:00:00Z' },
        { id: 'o3', folio: 'OP-0104', producto: 'Pastel de chocolate', estado: 'DRAFT', cantidad: 2.5, costo: 0, cuando: '2026-12-01T10:00:00Z' },
    ],
};

describe('portada de Producción', () => {
    it('avisa la liberada vieja primero, luego los borradores y el rendimiento', () => {
        const p = armarPortadaDeProduccion(panorama, ahora);
        expect(p.contexto).toBe('Diciembre 2026 · 24 órdenes terminadas · 6 recetas activas');
        expect(p.atencion.map((a) => [a.id, a.gravedad])).toEqual([
            ['liberadas', 'alta'],
            ['borradores', 'media'],
            ['rendimiento', 'media'],
        ]);
        expect(p.atencion[0]!.texto).toBe('1 orden liberada tiene los insumos apartados y no se ha terminado — la más vieja lleva 4 días.');
        expect(p.atencion[1]!.texto).toBe('2 órdenes en borrador sin liberar: no apartan insumos hasta liberarse.');
        expect(p.atencion[2]!.texto).toBe('El rendimiento del mes va en 91.2%: se produjo menos de lo planeado.');
    });

    it('las cuatro cifras se miden en órdenes y en dinero, no en cantidades', () => {
        const p = armarPortadaDeProduccion(panorama, ahora);
        expect(p.cifras.map((c) => [c.id, c.valor])).toEqual([
            ['hoy', 3],
            ['costo', 18450.5],
            ['rendimiento', 91.2],
            ['pendientes', 3],
        ]);
        expect(p.cifras[0]!.detalle).toBe('por $2,100.00 de costo');
        expect(p.cifras[3]!.detalle).toBe('1 liberada · 2 en borrador');
    });

    it('el panorama son los 4 que más costaron y «otros»; lo reciente, las órdenes', () => {
        const p = armarPortadaDeProduccion(panorama, ahora);
        expect(p.panorama!.barras.map((b) => [b.etiqueta, b.valor, b.atenuada])).toEqual([
            ['Bolillo', 6200, false],
            ['Concha', 4100, false],
            ['Pastel de chocolate', 3900.5, false],
            ['Dona', 2000, false],
            ['Otros 2 productos', 2250, true],
        ]);
        expect(p.reciente!.movimientos.map((m) => [m.etiqueta, m.tono, m.texto, m.importe])).toEqual([
            ['Terminada', 'entra', 'OP-0102 · Bolillo · 240', 720],
            ['Liberada', 'neutro', 'OP-0103 · Concha · 120', null],
            ['Borrador', 'neutro', 'OP-0104 · Pastel de chocolate · 2.5', null],
        ]);
    });

    it('sin órdenes terminadas no hay rendimiento ni aviso; sin recetas, sí avisa', () => {
        const p = armarPortadaDeProduccion(
            {
                ...panorama,
                recetasActivas: 0,
                delMes: { ordenes: 0, costo: 0, producido: 0, planeado: 0 },
                deHoy: { ordenes: 0, costo: 0 },
                pendientes: { borradores: 0, liberadas: 0, diasDeLaMasVieja: null },
                porProducto: [],
            },
            ahora,
        );
        expect(p.atencion.map((a) => a.id)).toEqual(['sin-recetas']);
        expect(p.cifras[2]!.valor).toBeNull();
        expect(p.cifras[0]!.detalle).toBe('ninguna todavía');
        expect(p.panorama!.nota).toBe('Todavía no se termina ninguna orden este mes.');
    });

    it('un rendimiento bajo 85% es grave; una liberada reciente, no', () => {
        const p = armarPortadaDeProduccion(
            { ...panorama, delMes: { ...panorama.delMes, producido: 800 }, pendientes: { borradores: 0, liberadas: 2, diasDeLaMasVieja: 1 } },
            ahora,
        );
        expect(p.atencion.map((a) => [a.id, a.gravedad])).toEqual([
            ['rendimiento', 'alta'],
            ['liberadas', 'media'],
        ]);
        expect(p.atencion[1]!.texto).toBe('2 órdenes liberadas tienen los insumos apartados y no se han terminado — la más vieja lleva 1 día.');
    });

    it('sin recetas ni órdenes, primeros pasos (PO-3)', () => {
        const p = armarPortadaDeProduccion({ ...panorama, hayProduccion: false }, ahora);
        expect(p.cifras).toEqual([]);
        expect(p.primerosPasos!.pasos.map((x) => x.ruta)).toEqual(['recetas', 'ordenes', 'configuracion/general']);
    });
});
