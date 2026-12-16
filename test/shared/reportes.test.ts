import { describe, expect, it } from 'vitest';
import {
    nombreDeArchivoDeReporte,
    periodoDeComparacion,
    resolverFecha,
    resolverPeriodo,
    textoDelRango,
    variacion,
    diasDelRango,
} from '../../src/shared/reportes';

describe('resolverPeriodo', () => {
    const hoy = '2026-12-16';
    it('este mes va del 1 a hoy, no al fin de mes', () => {
        expect(resolverPeriodo('este-mes', hoy)).toEqual({ desde: '2026-12-01', hasta: '2026-12-16' });
    });
    it('mes pasado es el mes entero', () => {
        expect(resolverPeriodo('mes-pasado', hoy)).toEqual({ desde: '2026-11-01', hasta: '2026-11-30' });
        expect(resolverPeriodo('mes-pasado', '2026-01-10')).toEqual({ desde: '2025-12-01', hasta: '2025-12-31' });
    });
    it('últimos 7 cuenta hoy', () => {
        expect(resolverPeriodo('ultimos-7', hoy)).toEqual({ desde: '2026-12-10', hasta: hoy });
    });
    it('últimos 3 meses arranca el día 1 de hace dos meses', () => {
        expect(resolverPeriodo('ultimos-3-meses', hoy)).toEqual({ desde: '2026-10-01', hasta: hoy });
        expect(resolverPeriodo('ultimos-3-meses', '2026-02-05')).toEqual({ desde: '2025-12-01', hasta: '2026-02-05' });
    });
    it('año pasado y libre', () => {
        expect(resolverPeriodo('anio-pasado', hoy)).toEqual({ desde: '2025-01-01', hasta: '2025-12-31' });
        expect(resolverPeriodo('libre', hoy)).toBeNull();
    });
});

describe('resolverFecha', () => {
    it('fin del mes pasado y del año pasado', () => {
        expect(resolverFecha('fin-mes-pasado', '2026-03-10')).toBe('2026-02-28');
        expect(resolverFecha('fin-anio-pasado', '2026-03-10')).toBe('2025-12-31');
    });
});

describe('periodoDeComparacion', () => {
    it('el anterior es igual de largo: 109 días contra 109', () => {
        const r = { desde: '2026-03-12', hasta: '2026-06-28' };
        const c = periodoDeComparacion(r, 'anterior')!;
        expect(diasDelRango(r)).toBe(109);
        expect(diasDelRango(c)).toBe(109);
        expect(c.hasta).toBe('2026-03-11');
    });
    it('este mes al 16 contra el 1–16 del mes anterior, no contra el mes entero', () => {
        expect(periodoDeComparacion({ desde: '2026-12-01', hasta: '2026-12-16' }, 'mismo-tramo-mes-anterior')).toEqual({ desde: '2026-11-01', hasta: '2026-11-16' });
    });
    it('el 31 sin pareja cae al último día del mes', () => {
        expect(periodoDeComparacion({ desde: '2026-03-01', hasta: '2026-03-31' }, 'mismo-tramo-mes-anterior')).toEqual({ desde: '2026-02-01', hasta: '2026-02-28' });
    });
    it('año pasado y ninguna', () => {
        expect(periodoDeComparacion({ desde: '2026-12-01', hasta: '2026-12-16' }, 'anio-pasado')).toEqual({ desde: '2025-12-01', hasta: '2025-12-16' });
        expect(periodoDeComparacion({ desde: '2026-12-01', hasta: '2026-12-16' }, 'ninguna')).toBeNull();
    });
});

describe('textos y archivos', () => {
    it('lee el rango como la maqueta', () => {
        expect(textoDelRango({ desde: '2026-12-01', hasta: '2026-12-16' })).toBe('1 – 16 dic 2026');
        expect(textoDelRango({ desde: '2026-03-15', hasta: '2026-04-15' })).toBe('15 mar – 15 abr 2026');
        expect(textoDelRango({ desde: '2025-12-20', hasta: '2026-01-05' })).toBe('20 dic 2025 – 5 ene 2026');
    });
    it('un solo nombre de archivo para toda la suite', () => {
        expect(nombreDeArchivoDeReporte('Gastos por concepto', { desde: '2026-12-01', hasta: '2026-12-16' }, 'xlsx')).toBe('gastos-por-concepto_2026-12-01_2026-12-16.xlsx');
        expect(nombreDeArchivoDeReporte('Antigüedad de saldos', '2026-12-16', 'pdf')).toBe('antiguedad-de-saldos_2026-12-16.pdf');
    });
    it('el color dice si es bueno, no si sube', () => {
        expect(variacion(112, 100, false)).toEqual({ texto: '+12 %', malo: true });
        expect(variacion(112, 100, true)).toEqual({ texto: '+12 %', malo: false });
        expect(variacion(5, 0, true).malo).toBeNull();
    });
});
