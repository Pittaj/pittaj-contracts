import { describe, expect, it } from 'vitest';
import { dinero, ordenarAvisos, portadaAlcanzable, proporciones, variacion, type AvisoDePortada, type PortadaResponse } from '../../src/portada';

const aviso = (id: string, gravedad: 'alta' | 'media'): AvisoDePortada => ({ id, gravedad, texto: id, accion: { texto: 'Ver', ruta: 'x' } });

describe('portada', () => {
    it('los avisos van de lo más urgente a lo menos, y son cinco como mucho', () => {
        const r = ordenarAvisos([aviso('m1', 'media'), aviso('a1', 'alta'), aviso('m2', 'media'), aviso('a2', 'alta'), aviso('m3', 'media'), aviso('m4', 'media')]);
        expect(r.map((a) => a.id)).toEqual(['a1', 'a2', 'm1', 'm2', 'm3']);
    });

    it('las barras se miden contra la mayor; todas en cero quedan en cero', () => {
        expect(proporciones([50, 100, 25])).toEqual([0.5, 1, 0.25]);
        expect(proporciones([0, 0])).toEqual([0, 0]);
        expect(proporciones([-40, 80])).toEqual([0.5, 1]);
    });

    it('la variación es entera y no se inventa sin base', () => {
        expect(variacion(106, 100)).toBe(6);
        expect(variacion(98, 100)).toBe(-2);
        expect(variacion(10, 0)).toBeNull();
    });

    it('el dinero va en pesos con centavos', () => {
        expect(dinero(18640)).toBe('$18,640.00');
    });
});

describe('cuandoCorto', () => {
    const ahora = new Date(2026, 10, 29, 18, 0);
    it('hoy y ayer llevan la hora; antes, el día', async () => {
        const { cuandoCorto } = await import('../../src/portada');
        expect(cuandoCorto(new Date(2026, 10, 29, 17, 42).toISOString(), ahora)).toBe('Hoy, 5:42 p.m.');
        expect(cuandoCorto(new Date(2026, 10, 28, 9, 5).toISOString(), ahora)).toBe('Ayer, 9:05 a.m.');
        expect(cuandoCorto(new Date(2026, 10, 29, 0, 15).toISOString(), ahora)).toBe('Hoy, 12:15 a.m.');
        expect(cuandoCorto(new Date(2026, 10, 27, 12, 0).toISOString(), ahora)).toBe('27 nov');
        expect(cuandoCorto(new Date(2025, 11, 31, 12, 0).toISOString(), ahora)).toBe('31 dic 2025');
    });
});

describe('portadaAlcanzable', () => {
    const p: PortadaResponse = {
        contexto: 'x',
        atencion: [aviso('vencidos', 'alta'), { id: 'dif', gravedad: 'media', texto: 'dif', accion: { texto: 'Conciliar', ruta: 'conciliacion' } }],
        cifras: [
            { id: 'disp', valor: 1, formato: 'dinero', etiqueta: 'Disponible', detalle: null, variacion: null, subirEsBueno: true, enlace: { texto: 'Ver saldos', ruta: 'reportes/saldos' } },
            { id: 'pagar', valor: 0, formato: 'dinero', etiqueta: 'Por pagar', detalle: null, variacion: null, subirEsBueno: false, enlace: { texto: 'Ver calendario', ruta: 'calendario' } },
        ],
        panorama: { titulo: 'Saldo', barras: [{ id: 'b', etiqueta: 'BBVA', valor: 1, formato: 'dinero', proporcion: 1, atenuada: false, ruta: 'cuentas' }], nota: null, verTodo: { texto: 'Ver', ruta: 'flujo' } },
        reciente: { movimientos: [{ id: 'm', cuando: '2026-11-29T12:00:00Z', etiqueta: 'Gasto', tono: 'sale', texto: 'Luz', importe: -1, ruta: 'movimientos' }], verTodo: { texto: 'Ver', ruta: 'movimientos' } },
        accesos: [{ texto: 'Conciliación', ruta: 'conciliacion' }, { texto: 'Saldos', ruta: 'reportes/saldos' }],
        primerosPasos: null,
        calculadaEn: '2026-11-29T12:00:00Z',
    };
    const sinConciliarNiCalendario = (r: string) => !['conciliacion', 'calendario', 'flujo', 'x'].includes(r);

    it('quita los avisos sin a dónde ir y los accesos que no se alcanzan', () => {
        const r = portadaAlcanzable(p, sinConciliarNiCalendario);
        expect(r.atencion).toEqual([]);
        expect(r.accesos.map((a) => a.ruta)).toEqual(['reportes/saldos']);
    });

    it('deja las cifras, las barras y los movimientos, solo sin enlace', () => {
        const r = portadaAlcanzable(p, sinConciliarNiCalendario);
        expect(r.cifras.map((c) => c.enlace?.ruta ?? null)).toEqual(['reportes/saldos', null]);
        expect(r.panorama!.barras[0]!.ruta).toBe('cuentas');
        expect(r.panorama!.verTodo).toBeNull();
        expect(r.reciente!.verTodo!.ruta).toBe('movimientos');
    });
});
