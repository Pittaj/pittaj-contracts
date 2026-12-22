/**
 * @fileoverview (2026-12-22) Tanda G1 · Alta y edición de una caja registradora desde la web.
 * @module Contracts/Register/Schemas
 *
 * Antes la caja solo se definía en el escritorio y la nube era relevo de sync. Por el mandato de
 * paridad la web también la da de alta y la edita. Las reglas son las del escritorio
 * (`RegisterName`, `RegisterCode`): nombre de 2 a 50; código de 1 a 5 letras o dígitos, en
 * mayúsculas. El código es la etiqueta corta de la caja («C1»); ya no es la serie de folios (esa la
 * reparte la nube al registrar el equipo, 2026-09-02).
 */

import { z } from 'zod';
import { REGISTER_STATUSES } from './getRegisters.schema.js';

const campos = {
    name: z
        .string({ required_error: 'El nombre de la caja es requerido' })
        .trim()
        .min(2, 'El nombre debe tener al menos 2 caracteres')
        .max(50, 'El nombre no puede exceder 50 caracteres'),
    code: z
        .string({ required_error: 'El código de la caja es requerido' })
        .trim()
        .transform((v) => v.toUpperCase())
        .pipe(z.string().regex(/^[A-Z0-9]{1,5}$/, 'El código lleva de 1 a 5 letras o números (ej. C1)')),
    location: z.string().trim().max(100, 'La ubicación no puede exceder 100 caracteres').nullish(),
    description: z.string().trim().max(500, 'La descripción no puede exceder 500 caracteres').nullish(),
    status: z.enum(REGISTER_STATUSES).optional(),
};

/** POST /api/registers — el id nace en quien la crea (sync-ready), como en el escritorio. */
export const createRegisterSchema = z.object({ id: z.string().uuid('El ID debe ser un UUID válido'), ...campos }).strict();

/** PUT /api/registers/:id — `version` es la que se leyó: si cambió, 409 y no se pisa. */
export const updateRegisterSchema = z
    .object({ ...campos, version: z.number().int().min(1, 'Falta la versión leída') })
    .strict();

export type CreateRegisterRequest = z.infer<typeof createRegisterSchema>;
export type UpdateRegisterRequest = z.infer<typeof updateRegisterSchema>;
