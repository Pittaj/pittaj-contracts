/**
 * @fileoverview Schema Zod para actualización de empresa.
 *
 * Define reglas de validación para PUT /companies/:id:
 * - Version requerida para OCC
 * - Campos opcionales para actualización parcial
 *
 * @module Contracts/Company
 * @version 1.0.0
 * @since 2025
 */
import { z } from 'zod';
import { CATEGORIAS_DE_IEPS } from '../../tax/iepsDeLaLey.js';
import { zonaHorariaSchema } from '../../shared/fechas.js';
import { codigoPostalSchema, regimenFiscalSchema } from '../perfilFiscal.js';

const TAX_ID_REGEX = /^[A-Z0-9-]{8,20}$/i;

export const updateCompanySchema = z.object({
  version: z.number().int().min(1, 'La version debe ser mayor o igual a 1'),
  name: z.string().min(2).max(100).trim().optional(),
  // legalName/taxId son opcionales en la empresa: undefined = sin cambio, null = limpiar el valor
  legalName: z.string().min(2).max(200).trim().nullish(),
  taxId: z.string().regex(TAX_ID_REGEX, 'Tax ID debe ser alfanumérico (8-20 caracteres)').trim().toUpperCase().nullish(),
  isDefault: z.boolean().optional(),
  /** D3 · `undefined` = no cambia; `null` = la zona del centro. */
  timezone: zonaHorariaSchema,
  /** D8 · Las clases de IEPS por las que la empresa causa IEPS (undefined = sin cambio). */
  iepsCategorias: z.array(z.enum(CATEGORIAS_DE_IEPS)).max(9).optional(),
  /** I2 · IM-6 · Inscrita en el estímulo de la región fronteriza (IVA 8 %). `undefined` = sin cambio. */
  estimuloFrontera: z.boolean().optional(),
  /** F2 · Régimen fiscal del SAT con el que timbra la empresa (`undefined` = sin cambio, `null` = limpiar). */
  taxRegime: regimenFiscalSchema,
  /** F2 · CP del lugar de expedición de sus CFDI (`undefined` = sin cambio, `null` = limpiar). */
  expeditionZip: codigoPostalSchema,
});

export type UpdateCompanyRequest = z.infer<typeof updateCompanySchema>;
