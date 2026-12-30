import { describe, expect, it } from 'vitest';
import { idDeterminista } from '../../src/shared/idDeterminista';
import { SEED_TAXES } from '../../src/seed';
import { CATEGORIAS_DE_IEPS } from '../../src/tax/iepsDeLaLey';
import {
    IMPUESTOS_DE_LA_LEY,
    emparejarConLaLey,
    idDelImpuestoDeLaLey,
    impuestoDeLaLey,
    validarImpuestoEspecial,
} from '../../src/tax/impuestosDeLaLey';

const TENANT = '11111111-1111-4111-8111-111111111111';

describe('I0 · los impuestos de la ley', () => {
    it('cada clave es única', () => {
        const claves = IMPUESTOS_DE_LA_LEY.map((i) => i.clave);
        expect(new Set(claves).size).toBe(claves.length);
    });

    it('cada IEPS lleva su clase, y la clase existe', () => {
        for (const i of IMPUESTOS_DE_LA_LEY.filter((x) => x.kind === 'IEPS')) {
            expect(i.iepsCategoria, i.clave).toBeDefined();
            expect(CATEGORIAS_DE_IEPS, i.clave).toContain(i.iepsCategoria);
            expect(i.satCode, i.clave).toBe('003');
        }
    });

    it('el IEPS nunca viene encendido; el IVA general, tasa 0, exento y no objeto sí (IM-5)', () => {
        expect(IMPUESTOS_DE_LA_LEY.filter((i) => i.encendidoDeFabrica).map((i) => i.clave).sort()).toEqual(
            ['iva.0', 'iva.16', 'iva.exento', 'no-objeto'],
        );
    });

    it('la frontera no se elige en el producto (IM-6)', () => {
        expect(impuestoDeLaLey('iva.8.frontera')?.seleccionableEnProducto).toBe(false);
    });

    it('cada uno cita su fundamento y desde cuándo rige', () => {
        for (const i of IMPUESTOS_DE_LA_LEY) {
            expect(i.articulo.length, i.clave).toBeGreaterThan(5);
            expect(i.vigenteDesde, i.clave).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        }
    });

    it('las cuotas dicen por qué unidad se pagan; las tasas, no', () => {
        for (const i of IMPUESTOS_DE_LA_LEY) {
            if (i.satFactor === 'Cuota') expect(i.unidadDeCuota, i.clave).toBeDefined();
            else expect(i.unidadDeCuota, i.clave).toBeUndefined();
        }
    });

    it('los valores de la reforma 2026 (DOF 07-11-2025)', () => {
        expect(impuestoDeLaLey('ieps.c.cigarros')?.tasaOCuota).toBe(2);
        expect(impuestoDeLaLey('ieps.c.nicotina')?.tasaOCuota).toBe(1);
        expect(impuestoDeLaLey('ieps.g.azucar')?.tasaOCuota).toBe(3.0818);
        expect(impuestoDeLaLey('ieps.g.edulcorante')?.tasaOCuota).toBe(1.5);
        expect(impuestoDeLaLey('ieps.k')?.tasaOCuota).toBe(0.08);
        expect(impuestoDeLaLey('ieps.j')?.tasaOCuota).toBe(0.08);
    });
});

describe('IM-3 · el id es el mismo en la nube y en cada computadora', () => {
    it('mismo algoritmo que deterministicUuidV4 de la nube e IdDeterminista.DeSemilla del escritorio', () => {
        // Vectores compartidos con `ImpuestosDeLaLeyTests.cs` y con la nube.
        expect(idDeterminista('hola')).toBe('7b6a9da6-6e48-42cc-a291-f06779b9c23f');
        expect(idDelImpuestoDeLaLey(TENANT, 'iva.16')).toBe('413dcccb-996b-4fd6-b5c5-f2164cf8a07d');
        expect(idDelImpuestoDeLaLey(TENANT, 'ieps.j')).toBe('f859d32b-7cfd-4623-897c-deb03add8223');
    });

    it('no depende de mayúsculas del tenant, sí del tenant y de la clave', () => {
        expect(idDelImpuestoDeLaLey(TENANT.toUpperCase(), 'iva.16')).toBe(idDelImpuestoDeLaLey(TENANT, 'iva.16'));
        expect(idDelImpuestoDeLaLey(TENANT, 'iva.0')).not.toBe(idDelImpuestoDeLaLey(TENANT, 'iva.16'));
        expect(idDelImpuestoDeLaLey('22222222-2222-4222-8222-222222222222', 'iva.16')).not.toBe(idDelImpuestoDeLaLey(TENANT, 'iva.16'));
    });
});

describe('IM-10 · emparejar lo que el negocio ya tiene', () => {
    it('los cuatro que se sembraban hasta hoy se emparejan con los de la ley', () => {
        expect(SEED_TAXES.map((t) => emparejarConLaLey(t)?.clave)).toEqual(['iva.16', 'iva.0', 'iva.exento', 'no-objeto']);
    });

    it('un IEPS capturado a mano con su clase se empareja', () => {
        expect(emparejarConLaLey({ kind: 'IEPS', satFactor: 'Tasa', rate: 0.08, iepsCategoria: 'J' })?.clave).toBe('ieps.j');
        expect(emparejarConLaLey({ kind: 'IEPS', satFactor: 'Cuota', rate: 3.0818, iepsCategoria: 'G' })?.clave).toBe('ieps.g.azucar');
    });

    it('sin clase y con dos de la ley iguales no se adivina', () => {
        expect(emparejarConLaLey({ kind: 'IEPS', satFactor: 'Tasa', rate: 0.08, iepsCategoria: null })).toBeNull();
        // Cigarros y puros: mismo 200 %, misma clase C. Tampoco.
        expect(emparejarConLaLey({ kind: 'IEPS', satFactor: 'Tasa', rate: 2, iepsCategoria: 'C' })).toBeNull();
    });

    it('lo que no es de la ley queda como especial', () => {
        expect(emparejarConLaLey({ kind: 'IEPS', satFactor: 'Tasa', rate: 1.6, iepsCategoria: 'C' })).toBeNull(); // el 160 % de antes de 2026
        expect(emparejarConLaLey({ kind: 'LOCAL', satFactor: 'Tasa', rate: 0.03 })).toBeNull();
    });
});

describe('IM-9 · un especial se valida contra lo que acepta el SAT', () => {
    it('IVA solo 16, 8 o 0', () => {
        expect(validarImpuestoEspecial({ kind: 'IVA', satFactor: 'Tasa', rate: 0.16 }).valido).toBe(true);
        expect(validarImpuestoEspecial({ kind: 'IVA', satFactor: 'Tasa', rate: 0.15 }).valido).toBe(false);
    });

    it('IEPS por tasa, solo las de la ley; por cuota, cualquiera positiva', () => {
        expect(validarImpuestoEspecial({ kind: 'IEPS', satFactor: 'Tasa', rate: 0.265 }).valido).toBe(true);
        const mala = validarImpuestoEspecial({ kind: 'IEPS', satFactor: 'Tasa', rate: 0.1 });
        expect(mala.valido).toBe(false);
        expect(mala.motivo).toContain('26.5 %');
        expect(validarImpuestoEspecial({ kind: 'IEPS', satFactor: 'Cuota', rate: 0.42 }).valido).toBe(true);
        expect(validarImpuestoEspecial({ kind: 'IEPS', satFactor: 'Cuota', rate: 0 }).valido).toBe(false);
    });

    it('locales entre 0 y 100 %', () => {
        expect(validarImpuestoEspecial({ kind: 'LOCAL', satFactor: 'Tasa', rate: 0.03 }).valido).toBe(true);
        expect(validarImpuestoEspecial({ kind: 'LOCAL', satFactor: 'Tasa', rate: 3 }).valido).toBe(false);
    });
});

describe('T2 de P-011 · nombrar y ordenar para elegir', () => {
    it('los de la ley con su nombre de la ley, por uso; los especiales al final', async () => {
        const { ordenarParaElegir, nombreParaElegir } = await import('../../src/tax/impuestosDeLaLey.js');
        const guardados = [
            { name: 'Exento', clave: 'iva.exento' },
            { name: 'IVA 16%', clave: 'iva.16' },
            { name: 'Mi tasa', clave: null },
            { name: 'No objeto de impuesto', clave: 'no-objeto' },
            { name: 'Tasa 0', clave: 'iva.0' },
        ];
        expect(ordenarParaElegir(guardados).map(nombreParaElegir)).toEqual([
            'IVA 16 %', 'IVA tasa 0 %', 'Exento de IVA', 'No objeto de impuesto', 'Mi tasa',
        ]);
    });
});
