/**
 * @fileoverview plan-funciones · Encender o apagar una función del negocio.
 * @module Contracts/Suite
 */

import { z } from 'zod';
import { IDS_DE_FUNCION } from '../funciones.js';

const ERROR_MESSAGES = {
    FUNCION_DESCONOCIDA: 'Función desconocida',
} as const;

/** PUT /api/suite/funciones/:id — encenderla o apagarla. Apagar solo esconde (FU-6). */
export const guardarFuncionSchema = z
    .object({
        encendida: z.boolean(),
    })
    .strict();

export type GuardarFuncionRequest = z.infer<typeof guardarFuncionSchema>;

/** Lo guardado en `tenant_settings` bajo `suite.funciones`. */
export const funcionesDelTenantSchema = z
    .record(z.string(), z.boolean())
    .refine((r) => Object.keys(r).every((k) => IDS_DE_FUNCION.includes(k)), {
        message: ERROR_MESSAGES.FUNCION_DESCONOCIDA,
    });

export const esIdDeFuncion = (v: unknown): v is string => typeof v === 'string' && IDS_DE_FUNCION.includes(v);

export const SUITE_FUNCIONES_ERROR_MESSAGES = ERROR_MESSAGES;
