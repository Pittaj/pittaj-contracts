import { describe, expect, it } from 'vitest';
import { dinero, ordenarAvisos, proporciones, variacion, type AvisoDePortada } from '../../src/portada';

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
