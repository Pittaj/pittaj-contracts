/**
 * @fileoverview Alta y edición de operadores desde la web (Organización › Operadores).
 *
 * El operador entra con usuario y contraseña en una computadora. Hasta el 2026-11-29 solo se
 * daba de alta y se editaba en el escritorio; ahora también en la web, y el sync lo baja a cada
 * computadora. Lo único que sigue siendo del escritorio es el **PIN de mostrador**: no viaja a
 * la nube (ADR-016), así que se pone en la computadora donde se usa.
 *
 * Las reglas son las del escritorio (`OperatorHandlers.cs`): el usuario se guarda en minúsculas y
 * es único en la cuenta, y la contraseña tiene al menos 4 caracteres.
 *
 * @module Contracts/Operator/Schemas
 */

import { z } from 'zod';

/** Mínimo de la contraseña de un operador: el mismo que pide el escritorio. */
export const OPERATOR_PASSWORD_MIN = 4;

const ids = z.array(z.string().uuid()).max(500);

const contrasena = z
    .string()
    .min(OPERATOR_PASSWORD_MIN, `La contraseña debe tener al menos ${OPERATOR_PASSWORD_MIN} caracteres.`)
    .max(200);

/** POST /api/operators — alta. El id lo genera quien lo crea (sync-ready). */
export const createOperatorSchema = z.object({
    id: z.string().uuid(),
    username: z
        .string()
        .trim()
        .min(1, 'Escribe el usuario.')
        .max(60)
        .regex(/^[^\s]+$/, 'El usuario no lleva espacios.')
        .transform((u) => u.toLowerCase()),
    displayName: z.string().trim().min(1, 'Escribe el nombre.').max(100),
    password: contrasena,
    roleIds: ids.default([]),
    /** Vacío = todas las sucursales. */
    locationIds: ids.default([]),
    /** Vacío = todas las líneas de negocio. */
    businessLineIds: ids.default([]),
    departmentId: z.string().uuid().nullable().optional(),
});

/**
 * PUT /api/operators/:id — edición. `version` es la que se leyó: si alguien lo cambió mientras
 * tanto (en otra pestaña o en una computadora), se rechaza en vez de pisarlo.
 *
 * El alcance (`locationIds`, `businessLineIds`) de un operador vinculado a un usuario de la nube
 * no se cambia aquí: lo hereda de ese usuario.
 */
export const updateOperatorSchema = z.object({
    version: z.number().int().min(1),
    displayName: z.string().trim().min(1, 'Escribe el nombre.').max(100),
    isActive: z.boolean(),
    roleIds: ids,
    locationIds: ids,
    businessLineIds: ids,
    departmentId: z.string().uuid().nullable(),
});

/** POST /api/operators/:id/password — poner una contraseña nueva. */
export const setOperatorPasswordSchema = z.object({
    version: z.number().int().min(1),
    password: contrasena,
});

export const operatorIdParamSchema = z.object({ id: z.string().uuid() });

export type CreateOperatorRequest = z.infer<typeof createOperatorSchema>;
export type CreateOperatorInput = z.input<typeof createOperatorSchema>;
export type UpdateOperatorRequest = z.infer<typeof updateOperatorSchema>;
export type SetOperatorPasswordRequest = z.infer<typeof setOperatorPasswordSchema>;
