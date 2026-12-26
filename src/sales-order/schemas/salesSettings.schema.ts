/**
 * @fileoverview Configuración de Ventas de la cuenta (tanda B de la auditoría de pantallas, 2026-12-26).
 * @module Contracts/SalesOrder/Schemas/SalesSettings
 *
 * Mismo canal que Inventario y Producción: no se guarda como documento, viaja como claves
 * `sales.<sección>.<campo>` de `tenant_settings`, que ya resuelven el sync entre la nube y el
 * escritorio sin red (último en escribir gana, **por clave**). Por eso no hay `version`.
 *
 * Solo lleva lo que cambia una conducta en las dos puntas, y por omisión todo vale lo que valía
 * cuando estaba fijo en el código — nadie nota nada hasta que lo cambia:
 * - `quotes.validityDays`: la vigencia que propone una cotización nueva (era 15).
 * - `deliveries.staleAfterDays`: desde cuántos días sin facturar una remisión cuenta como «vieja»
 *   en la lista, la portada y el reporte de Remitido sin facturar (era 30).
 * - `customers.defaultPaymentTermId`: la condición de pago «general», la que toma un cliente sin
 *   condición propia ni de su grupo (era ninguna: contado, o los días de crédito del cliente).
 *
 * La traducción es {@link CLAVES_DE_VENTAS}; el escritorio la espeja en `ConfiguracionDeVentas.cs`.
 */
import { z } from 'zod';
import { documentoDeClaves } from '../../shared/documentoDeClaves.js';

export const LIMITES_CONFIGURACION_DE_VENTAS = { MAX_DIAS: 365 } as const;

export const salesSettingsSchema = z.object({
    quotes: z
        .object({
            /** Días que propone una cotización nueva como vigencia. Se puede cambiar en cada una. */
            validityDays: z.number().int().min(1).max(LIMITES_CONFIGURACION_DE_VENTAS.MAX_DIAS).default(15),
        })
        .default({}),
    deliveries: z
        .object({
            /** Días sin facturar después de los cuales una remisión se marca como vieja. */
            staleAfterDays: z.number().int().min(1).max(LIMITES_CONFIGURACION_DE_VENTAS.MAX_DIAS).default(30),
        })
        .default({}),
    customers: z
        .object({
            /** La condición de pago general. Nula = contado (o los días de crédito del cliente). */
            defaultPaymentTermId: z.string().uuid().nullish(),
        })
        .default({}),
});

/** PUT /api/sales-settings — el documento entero (se guarda solo lo que cambió). */
export const updateSalesSettingsSchema = salesSettingsSchema;

export type SalesSettings = z.infer<typeof salesSettingsSchema>;
export type UpdateSalesSettingsRequest = z.input<typeof updateSalesSettingsSchema>;

/** GET /api/sales-settings. `updatedAt` = la clave más reciente. */
export interface SalesSettingsResponse extends SalesSettings {
    readonly updatedAt: string | null;
}

/** Prefijo de las claves. Va en `SYNCABLE_SETTING_PREFIXES` (nube) y en `SyncablePrefixes` (escritorio). */
export const SALES_SETTINGS_PREFIX = 'sales.';

/** El documento con todo por omisión. */
export const SALES_SETTINGS_DEFAULT: SalesSettings = salesSettingsSchema.parse({});

/** La traducción documento ↔ claves `sales.*`. */
export const CLAVES_DE_VENTAS = documentoDeClaves(salesSettingsSchema, SALES_SETTINGS_PREFIX);
