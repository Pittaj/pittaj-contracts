/**
 * Plan de Departamentos · El departamento de un renglón de gasto. Los mismos casos viven en
 * `Pittaj.Tests` (`DepartamentosTests`): si uno cambia, cambia el otro.
 */
import { describe, expect, it } from 'vitest';
import { departamentoDelGasto, departmentRefSchema } from '../../src/department/index.js';
import { createExpenseConceptSchema } from '../../src/expense-concept/index.js';

const PRODUCCION = '7f1d2c3e-4b5a-4c6d-8e9f-0a1b2c3d4e5f';
const ADMIN = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

describe('departamentoDelGasto', () => {
    it('sin elegir, sale del concepto', () => {
        expect(departamentoDelGasto(undefined, { defaultDepartmentId: PRODUCCION })).toBe(PRODUCCION);
    });
    it('lo que eligió quien captura manda sobre el concepto', () => {
        expect(departamentoDelGasto(ADMIN, { defaultDepartmentId: PRODUCCION })).toBe(ADMIN);
    });
    it('«Sin departamento» elegido a propósito se respeta', () => {
        expect(departamentoDelGasto(null, { defaultDepartmentId: PRODUCCION })).toBeNull();
    });
    it('sin concepto o concepto sin departamento: ninguno', () => {
        expect(departamentoDelGasto(undefined, null)).toBeNull();
        expect(departamentoDelGasto(undefined, { defaultDepartmentId: null })).toBeNull();
    });
    it('la referencia acepta vacío como nulo y distingue ausente', () => {
        expect(departmentRefSchema.parse('')).toBeNull();
        expect(departmentRefSchema.parse(undefined)).toBeUndefined();
        expect(departmentRefSchema.safeParse('no-es-uuid').success).toBe(false);
    });
    it('el concepto lleva su departamento por omisión', () => {
        const c = createExpenseConceptSchema.parse({
            id: ADMIN, name: 'Gas LP', ledgerAccountCode: '601-36', defaultDepartmentId: PRODUCCION,
        });
        expect(c.defaultDepartmentId).toBe(PRODUCCION);
    });
});
