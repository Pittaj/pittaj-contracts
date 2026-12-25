/**
 * @fileoverview S1 · Un documento en el que el cliente pagó de más.
 * @module Contracts/CustomerPayment
 */

import type { ReceivableDocumentType } from './GetReceivablesResponse.js';

/**
 * Viaja en `GetReceivablesResponse.aFavor`: los documentos con saldo negativo del mismo filtro.
 * `aFavor` es positivo — lo que el negocio le debe al cliente por ese documento.
 */
export interface SaldoAFavorResponse {
    readonly documentId: string;
    readonly documentType: ReceivableDocumentType;
    readonly documentNumber: string;
    readonly customerId: string;
    readonly customerName: string | null;
    readonly issuedAt: string;
    readonly aFavor: number;
}
