/**
 * La regla de la contraseña de una cuenta de Pittaj: **una sola**, en el registro, al restablecerla,
 * al cambiarla, al darla de alta un administrador y al aceptar una invitación.
 *
 * 8 o más caracteres, con al menos una mayúscula, una minúscula y un número. Cualquier símbolo vale
 * y ninguno se exige. Vive aquí porque el servidor no la puede revisar en el registro: recibe el
 * pre-hash Argon2id, no la contraseña. Si el formulario no la aplica, no la aplica nadie (QA de stage,
 * 2026-12-30: el registro aceptaba «abcdefgh»).
 */
import { z } from 'zod';

export const CONTRASENA_MINIMO = 8;
export const CONTRASENA_MAXIMO = 100;
export const CONTRASENA_FUERTE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

/** Lo que le falta a la contraseña, en palabras, para decirlo en pantalla. Vacío si cumple. */
export function faltaEnLaContrasena(contrasena: string): string[] {
    const falta: string[] = [];
    if (contrasena.length < CONTRASENA_MINIMO) falta.push(`${CONTRASENA_MINIMO} caracteres o más`);
    if (!/[A-Z]/.test(contrasena)) falta.push('una mayúscula');
    if (!/[a-z]/.test(contrasena)) falta.push('una minúscula');
    if (!/\d/.test(contrasena)) falta.push('un número');
    return falta;
}

function enUnaFrase(falta: string[]): string {
    if (falta.length === 1) return falta[0]!;
    return `${falta.slice(0, -1).join(', ')} y ${falta[falta.length - 1]}`;
}

/** La contraseña nueva de una cuenta. Un solo mensaje que dice todo lo que falta. */
export const contrasenaNuevaSchema = z
    .string()
    .max(CONTRASENA_MAXIMO, `La contraseña no puede pasar de ${CONTRASENA_MAXIMO} caracteres`)
    .superRefine((valor, ctx) => {
        const falta = faltaEnLaContrasena(valor);
        if (falta.length > 0) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: `A la contraseña le falta: ${enUnaFrase(falta)}.` });
        }
    });
