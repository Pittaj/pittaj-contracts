/**
 * @fileoverview Plan de Departamentos, D3: la persona tiene un departamento, y la Bitácora filtra
 * por el de quien lo hizo.
 */
import { describe, it, expect } from 'vitest';
import { updateUserSchema } from '../../src/user/schemas/updateUser.schema';
import { CreateUserSchema } from '../../src/user/schemas/createUser.schema';
import { getBitacoraSchema } from '../../src/audit/schemas/bitacora.schema';

const DEP = 'dddddddd-0000-4000-8000-000000000001';

describe('departamento de la persona', () => {
    it('ausente no toca, null lo quita, un uuid lo pone', () => {
        expect('departmentId' in updateUserSchema.parse({ firstName: 'Ana' })).toBe(false);
        expect(updateUserSchema.parse({ departmentId: null }).departmentId).toBeNull();
        expect(updateUserSchema.parse({ departmentId: DEP }).departmentId).toBe(DEP);
        expect(updateUserSchema.safeParse({ departmentId: 'cocina' }).success).toBe(false);
    });

    it('se puede dar al crear la cuenta', () => {
        const r = CreateUserSchema.safeParse({
            id: '11111111-1111-4111-8111-111111111111',
            firstName: 'Ana',
            lastName: 'Pérez',
            email: 'ana@ejemplo.com',
            password: 'Secreta1!',
            departmentId: DEP,
        });
        expect(r.success && r.data.departmentId).toBe(DEP);
    });

    it('la Bitácora filtra por el departamento de quien lo hizo', () => {
        expect(getBitacoraSchema.parse({ departmentId: DEP }).departmentId).toBe(DEP);
    });
});

describe('departamento en la póliza (D5)', () => {
    it('la partida manual lo acepta', async () => {
        const { journalLineSchema } = await import('../../src/accounting/schemas/postJournalEntry.schema');
        const r = journalLineSchema.parse({ ledgerAccountId: DEP, debit: 10, departmentId: DEP });
        expect(r.departmentId).toBe(DEP);
    });
});
