export * from './CustomerPaymentResponse.js';
export * from './GetCustomerPaymentsResponse.js';
export * from './GetReceivablesResponse.js';
export * from './GetDebtorsResponse.js';
export * from './SyncCustomerPaymentResponses.js';
export * from './GetAntiguedadDeClientesResponse.js';
export * from './SaldoAFavorResponse.js';

/**
 * Tanda E de la auditoría de pantallas · Un complemento de pago (REP) que salió de un cobro.
 * Un cobro aplicado a varias ventas facturadas a crédito (PPD) genera uno por venta. La ficha del cobro,
 * en la web y en el escritorio, los enseña sin tener que buscarlos en Fiscal.
 * GET /api/sales-cfdi/complementos-del-cobro/:cobroId
 */
export interface ComplementoDelCobro {
    id: string;
    /** La venta abonada (pos_tickets.id); su folio está en las aplicaciones del cobro. */
    ticketId: string;
    /** El folio de esa venta (null si ya no se encuentra). */
    ventaFolio: string | null;
    /** PENDING | STAMPED | FAILED | CANCELLED. */
    status: 'PENDING' | 'STAMPED' | 'FAILED' | 'CANCELLED';
    uuid: string | null;
    serie: string | null;
    folio: string | null;
    partiality: number;
    amount: number;
    stampedAt: string | null;
    lastError: string | null;
}
