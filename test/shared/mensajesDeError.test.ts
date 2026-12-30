import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
    fraseDeIssue,
    frasesDeValidacion,
    humanizarMensajeDeApi,
    humanizarSobreDeError,
} from '../../src/shared/mensajesDeError';

function issuesDe(schema: z.ZodTypeAny, valor: unknown) {
    const r = schema.safeParse(valor);
    if (r.success) throw new Error('debía fallar');
    return r.error.issues;
}

describe('mensajesDeError', () => {
    it('el ZodError de la prueba en stage (falta la versión) se lee como frase', () => {
        const issues = issuesDe(z.object({ version: z.number() }), {});
        expect(frasesDeValidacion(issues)).toBe(
            'La pantalla no trae la versión del registro: recárgala e inténtalo de nuevo.',
        );
        // Como llegaba a la pantalla: el JSON del message.
        const crudo = JSON.stringify(issues, null, 2);
        expect(humanizarMensajeDeApi(crudo)).toBe(frasesDeValidacion(issues));
    });

    it('nombra el campo y el renglón, y respeta los mensajes propios', () => {
        const schema = z.object({
            name: z.string().min(1),
            legalName: z.string().min(3),
            zip: z.string().regex(/^\d{5}$/, 'El código postal son cinco dígitos'),
            lines: z.array(z.object({ quantity: z.number().min(1) })),
        });
        const issues = issuesDe(schema, { name: '', legalName: 'ab', zip: '12', lines: [{ quantity: 1 }, { quantity: 0 }] });
        expect(issues.map(fraseDeIssue)).toEqual([
            'Falta el nombre.',
            'La razón social necesita al menos 3 caracteres.',
            'El código postal son cinco dígitos',
            'La cantidad del renglón 2 debe ser 1 o más.',
        ]);
    });

    it('falta, tipo equivocado, correo y opciones', () => {
        expect(fraseDeIssue(issuesDe(z.object({ taxId: z.string() }), {})[0])).toBe('Falta el RFC.');
        expect(fraseDeIssue(issuesDe(z.object({ amount: z.number() }), { amount: 'x' })[0])).toBe(
            'El monto no tiene un valor válido.',
        );
        expect(fraseDeIssue(issuesDe(z.object({ email: z.string().email() }), { email: 'x' })[0])).toBe(
            'El correo no tiene la forma de un correo (nombre@dominio).',
        );
        expect(fraseDeIssue(issuesDe(z.object({ currency: z.enum(['MXN', 'USD']) }), { currency: 'EUR' })[0])).toBe(
            'La moneda no es una de las opciones.',
        );
        expect(fraseDeIssue(issuesDe(z.object({ rarito: z.string() }), {})[0])).toBe('Falta el campo «rarito».');
    });

    it('mensajes generales en inglés, «Required» suelto y el prefijo del PAC', () => {
        expect(humanizarMensajeDeApi('Validation error')).toBe('Revisa los datos');
        expect(humanizarMensajeDeApi('Internal Server Error')).toBe('Algo falló en el servidor; inténtalo de nuevo');
        expect(humanizarMensajeDeApi('Required', 'legalName')).toBe('Falta la razón social.');
        expect(humanizarMensajeDeApi('La solicitud no es válida.: Ya existe un CSD')).toBe(
            'El PAC rechazó la solicitud: Ya existe un CSD',
        );
        expect(humanizarMensajeDeApi('La venta ya está cancelada')).toBe('La venta ya está cancelada');
        expect(humanizarMensajeDeApi('[no es json')).toBe('[no es json');
        expect(humanizarMensajeDeApi('  ')).toBeNull();
    });

    it('el sobre conserva códigos y campos y solo cambia textos', () => {
        const sobre = humanizarSobreDeError({
            success: false,
            message: 'Validation error',
            data: null,
            errors: [{ field: 'version', message: 'Required', code: 'VALIDATION_ERROR' }],
        });
        expect(sobre).toEqual({
            success: false,
            message: 'Revisa los datos',
            data: null,
            errors: [
                {
                    field: 'version',
                    message: 'La pantalla no trae la versión del registro: recárgala e inténtalo de nuevo.',
                    code: 'VALIDATION_ERROR',
                },
            ],
        });
    });
});
