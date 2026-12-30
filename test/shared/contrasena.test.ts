import { describe, expect, it } from 'vitest';
import { contrasenaNuevaSchema, faltaEnLaContrasena } from '../../src/shared/contrasena.js';
import { registerFormSchema, resetPasswordFormSchema } from '../../src/auth/schemas/authFormSchemas.js';

describe('una sola regla de contraseña', () => {
    it('dice todo lo que falta', () => {
        expect(faltaEnLaContrasena('abcdefgh')).toEqual(['una mayúscula', 'un número']);
        expect(faltaEnLaContrasena('Tornillo#2026')).toEqual([]);
    });
    it('el registro ya no acepta «abcdefgh» (QA stage 2026-12-30)', () => {
        const r = registerFormSchema.safeParse({ fullName: 'Ana', email: 'a@b.mx', password: 'abcdefgh', confirmPassword: 'abcdefgh', acceptTerms: true });
        expect(r.success).toBe(false);
        expect(JSON.stringify(r.error?.issues)).toContain('una mayúscula y un número');
    });
    it('la invitación y el restablecimiento usan la misma', () => {
        expect(resetPasswordFormSchema.safeParse({ password: 'Tornillo2026', confirmPassword: 'Tornillo2026' }).success).toBe(true);
        expect(resetPasswordFormSchema.safeParse({ password: 'tornillo2026', confirmPassword: 'tornillo2026' }).success).toBe(false);
        expect(contrasenaNuevaSchema.safeParse('Ab1').success).toBe(false);
    });
});
