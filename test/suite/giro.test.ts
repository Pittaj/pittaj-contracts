/** plan-funciones F5 · Las preguntas del giro encienden funciones que existen, y solo con un «sí». */
import { describe, expect, it } from 'vitest';
import { IDS_DE_FUNCION, PREGUNTAS_DEL_GIRO, funcionesDelGiro, funcionesDelTenantSchema, nombresDelGiro } from '../../src/suite/index.js';

describe('Cuéntanos de tu negocio', () => {
    it('cada pregunta enciende funciones del catálogo', () => {
        for (const p of PREGUNTAS_DEL_GIRO) for (const id of p.enciende) expect(IDS_DE_FUNCION).toContain(id);
    });

    it('un «sí» enciende, un «no» o sin contestar no toca nada', () => {
        expect(funcionesDelGiro({})).toEqual({});
        expect(funcionesDelGiro({ fabrica: false, credito: true })).toEqual({ 'ventas.credito': true });
        const todo = funcionesDelGiro({ fabrica: true, credito: true, bodegas: true, caduca: true });
        expect(Object.keys(todo).sort()).toEqual(['inventario.bodegas', 'inventario.lotes', 'produccion', 'ventas.credito']);
        expect(funcionesDelTenantSchema.safeParse(todo).success).toBe(true);
    });

    it('el resumen dice los nombres', () => {
        expect(nombresDelGiro({ credito: true, fabrica: true })).toEqual(['Producción', 'Vender a crédito']);
    });
});
