/**
 * @fileoverview El departamento de un gasto: el área interna que lo consumió.
 * @module Contracts/Department
 *
 * Ver docs `historico/2026-11-departamentos.md`. Un departamento es un **área interna**
 * (Administración, Producción, Reparto), del lado del gasto. No es una categoría de producto ni
 * una línea de negocio.
 *
 * Se estampa en el renglón del gasto, igual que la línea. Si quien captura no lo elige, sale del
 * **concepto** (`defaultDepartmentId`). No sale de la persona que captura: la cajera que paga el
 * gas no es la cocina. El escritorio lleva el espejo en `Departamentos.DelGasto`, con los mismos
 * casos.
 */

import { z } from 'zod';

/**
 * Referencia opcional a un departamento: un UUID o `null` («Sin departamento»). `''` cuenta como
 * `null`. Ausente (`undefined`) significa «que lo decida el concepto»: es distinto de `null`, que
 * alguien eligió a propósito.
 */
export const departmentRefSchema = z
    .preprocess(
        (val) => (val === '' ? null : val),
        z.union([z.string().uuid('El departamento debe ser un UUID válido'), z.null()]),
    )
    .optional();

/**
 * El departamento con el que se guarda un renglón de gasto.
 *
 * - `elegido` es un id o `null`: manda lo que eligió quien captura, aunque sea «Sin departamento».
 * - `elegido` es `undefined`: no se dijo nada, así que sale el del concepto. Si el concepto
 *   tampoco tiene, queda `null`.
 */
export function departamentoDelGasto(
    elegido: string | null | undefined,
    concepto: { readonly defaultDepartmentId?: string | null } | null | undefined,
): string | null {
    if (elegido !== undefined) return elegido;
    return concepto?.defaultDepartmentId ?? null;
}

/** Nombre con que se enseña un renglón sin departamento. */
export const SIN_DEPARTAMENTO = 'Sin departamento';
