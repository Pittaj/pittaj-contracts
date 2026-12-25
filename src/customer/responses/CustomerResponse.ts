import type { ComercialDelCliente } from '../condicionesComerciales.js';
/**
 * @fileoverview Response DTO canónico de Customer
 * @module CustomerResponse
 * @version 1.0.0
 */

import type { CustomerCreditConfigPrimitives } from '../primitives/index.js';
import type { CustomerAddressPrimitives } from '../primitives/index.js';
import type { CustomerFiscalProfilePrimitives } from '../primitives/index.js';

export interface CustomerResponse {
    readonly id: string;
    readonly name: string;
    readonly code: string;
    readonly type: string;
    readonly status: string;
    readonly email: string | null;
    readonly phone: string | null;
    readonly taxId: string | null;
    /** Datos fiscales del receptor para el CFDI 4.0 (null si no factura). */
    readonly fiscalProfile: CustomerFiscalProfilePrimitives | null;
    readonly creditConfig: CustomerCreditConfigPrimitives;
    readonly address: CustomerAddressPrimitives | null;
    readonly notes: string | null;
    /** V1 · lista de precios, grupo y condición de pago propios del cliente (V-8, V-10). */
    readonly comercial: ComercialDelCliente;
    readonly tenantId: string;
    readonly createdAt: Date;
    readonly createdBy: string | null;
    readonly updatedAt: Date | null;
    readonly updatedBy: string | null;
    readonly version: number;
}
