/**
 * @fileoverview Schemas Zod para asignación de permisos a roles.
 *
 * Endpoints (montados bajo /api/roles):
 * - POST   /api/roles/:roleId/permissions              (body: { permissionId })
 * - DELETE /api/roles/:roleId/permissions/:permissionId
 * - GET    /api/roles/:roleId/permissions
 *
 * @module Contracts/RolePermission
 */

import { z } from 'zod';

/** Body de POST /api/roles/:roleId/permissions. */
export const assignPermissionToRoleSchema = z
  .object({
    permissionId: z.string().uuid('ID de permiso inválido'),
  })
  .strict();

export type AssignPermissionToRoleRequest = z.infer<typeof assignPermissionToRoleSchema>;

/** Path param de GET/POST /api/roles/:roleId/permissions. */
export const rolePermissionRoleIdParamSchema = z.object({
  roleId: z.string().uuid('ID de rol inválido'),
});

/** Path params de DELETE /api/roles/:roleId/permissions/:permissionId. */
export const revokePermissionParamSchema = z.object({
  roleId: z.string().uuid('ID de rol inválido'),
  permissionId: z.string().uuid('ID de permiso inválido'),
});

/**
 * PUT /api/roles/:roleId/permissions — la lista de permisos del rol en un solo paso (tanda B de
 * `ingenieria/tipos-de-pantalla.md`): lo que se agrega y lo que se quita. Un solo «Guardar» es una
 * sola versión en el historial del rol, no una por permiso.
 */
export const guardarPermisosDelRolSchema = z.object({
    added: z.array(z.string().uuid()).max(500).default([]),
    removed: z.array(z.string().uuid()).max(500).default([]),
});
export type GuardarPermisosDelRolInput = z.infer<typeof guardarPermisosDelRolSchema>;
