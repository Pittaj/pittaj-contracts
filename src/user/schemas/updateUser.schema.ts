import { z } from 'zod';

export const updateUserSchema = z.object({
  firstName: z.string().min(2).max(50).optional(),
  lastName: z.string().min(2).max(50).optional(),
  phone: z.string().min(10).max(15).optional().nullable(),
  language: z.enum(['es', 'en', 'pt']).optional(),
  timezone: z.string().max(50).optional(),
  preferences: z.record(z.unknown()).optional().nullable(),
  /**
   * Plan de Departamentos, D3: el área de la persona, solo como dato (reportes y Bitácora; no
   * limita lo que ve). Ausente = no se toca; `null` = sin departamento.
   */
  departmentId: z.string().uuid().nullable().optional(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
