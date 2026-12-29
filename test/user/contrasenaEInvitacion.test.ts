import { describe, expect, it } from 'vitest';
import { CreateUserSchema } from '../../src/user/schemas/createUser.schema';

const base = { id: '7f1c2a8e-4b1d-4c3e-9a2f-1b2c3d4e5f60', firstName: 'Ana', lastName: 'Prueba', email: 'ana@example.com' };

describe('alta de usuario: contraseña o invitación', () => {
    it('acepta cualquier símbolo en la contraseña (QA: «Tornillo#2026» no pasaba)', () => {
        expect(CreateUserSchema.safeParse({ ...base, password: 'Tornillo#2026' }).success).toBe(true);
        expect(CreateUserSchema.safeParse({ ...base, password: 'Tornillo2026' }).success).toBe(true);
    });

    it('sigue pidiendo mayúscula, minúscula y número', () => {
        expect(CreateUserSchema.safeParse({ ...base, password: 'tornillo#2026' }).success).toBe(false);
    });

    it('con invitar no hace falta contraseña', () => {
        expect(CreateUserSchema.safeParse({ ...base, invitar: true, rolParaElCorreo: 'Cajero' }).success).toBe(true);
    });

    it('sin invitar ni contraseña dice qué falta', () => {
        const r = CreateUserSchema.safeParse({ ...base });
        expect(r.success).toBe(false);
        expect(r.error?.issues[0]?.message).toMatch(/contraseña o invítalo/);
    });
});
