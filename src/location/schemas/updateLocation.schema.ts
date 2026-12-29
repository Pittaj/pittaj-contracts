/** @fileoverview Schema Zod para actualización de ubicación. */
import { REGIONES_FRONTERIZAS } from '../../tax/impuestoAlVender.js';
import { z } from 'zod';
import { zonaHorariaSchema } from '../../shared/fechas.js';
import { businessLineRefSchema } from '../../business-line/schemas/createBusinessLine.schema.js';

export const updateLocationSchema = z.object({
  version: z.number().int().min(1),
  name: z.string().min(2).max(100).trim().optional(),
  type: z.enum(['BRANCH', 'WAREHOUSE', 'OFFICE', 'FACTORY']).optional(),
  capabilities: z.object({
    hasPointOfSale: z.boolean(),
    hasInventory: z.boolean(),
    hasProduction: z.boolean(),
    hasShipping: z.boolean(),
    isHeadquarters: z.boolean(),
  }).optional(),
  // Alineado con CreateLocationSchema: country acepta el nombre completo (p.ej. "México"),
  // no solo código ISO-2 — antes min(2).max(2) rechazaba cualquier update con dirección.
  address: z.object({
    // Vacíos se permiten (sucursal sin dirección todavía); escritos, con su largo mínimo.
    street: z.string().trim().max(200).refine((v) => v === '' || v.length >= 5, 'La calle debe tener al menos 5 caracteres').default(''),
    city: z.string().trim().max(100).refine((v) => v === '' || v.length >= 2, 'La ciudad debe tener al menos 2 caracteres').default(''),
    state: z.string().trim().max(100).refine((v) => v === '' || v.length >= 2, 'El estado debe tener al menos 2 caracteres').default(''),
    country: z.string().min(2).max(100).trim(),
    zipCode: z.string().max(20).trim().optional(),
    coordinates: z.object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    }).optional(),
  }).optional(),
  isDefault: z.boolean().optional(),
  /** `undefined` = no cambia; `null` = quitarle la línea. */
  defaultBusinessLineId: businessLineRefSchema,
  /** D3 · `undefined` = no cambia; `null` = la de su empresa. */
  timezone: zonaHorariaSchema,
  /** I2 · IM-6 · Región del estímulo fronterizo de la sucursal. `undefined` = sin cambio; `null` = no está en la frontera. */
  regionFronteriza: z.enum(REGIONES_FRONTERIZAS).nullish(),
});

export type UpdateLocationRequest = z.infer<typeof updateLocationSchema>;
