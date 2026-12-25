/**
 * @fileoverview Zod schema para pedirle al motor que barra un rango.
 * @module Contracts/Accounting
 *
 * POST /api/accounting/companies/:companyId/post/{cash-closures|purchases|…}
 *
 * **El motor es un barrido, no un disparador por evento**: se le pide que pase sobre una
 * empresa y un rango, y contabiliza lo que encuentre sin póliza. Volver a pasarlo es seguro
 * —cada documento tiene una sola póliza— así que recuperarse de cualquier hueco es *"pásalo
 * otra vez"* en vez de una investigación.
 *
 * Sin `from`/`to` barre todo lo que haya. Con el id de un documento, solo ese.
 */

import { z } from 'zod';

export const runPostingSchema = z.object({
    /** `YYYY-MM-DD`. Sin él, desde el principio. */
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    /** `YYYY-MM-DD`. Sin él, hasta hoy. */
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export type RunPostingBody = z.infer<typeof runPostingSchema>;

/**
 * Los tipos de documento que el motor sabe contabilizar, con la ruta que los barre.
 *
 * **La venta y la compra NO tienen barrido propio de inventario**: la venta la postea el corte
 * y la compra su documento. Si alguien añadiera aquí un barrido de movimientos de venta, el
 * inventario se descargaría dos veces —y el asiento cuadraría igual de bien—, así que la lista
 * vive en un solo sitio a propósito.
 */
export const POSTING_SWEEPS = [
    { key: 'cash-closures', label: 'Cortes de caja' },
    { key: 'purchases', label: 'Compras recibidas' },
    { key: 'bank-transactions', label: 'Movimientos bancarios' },
    { key: 'stock-movements', label: 'Merma, ajuste, conteo e inicial' },
    // I4b: el traspaso recibido entre bodegas de cuentas distintas (reclasificación) o con faltante.
    { key: 'stock-transfers', label: 'Traspasos entre cuentas de inventario y faltantes' },
    // (2.85.0) El armado o desarmado de kits: solo la diferencia entre lo que entró y lo que salió.
    { key: 'kit-assemblies', label: 'Diferencias de armado y desarmado de kits' },
    { key: 'cash-movements', label: 'Movimientos de efectivo' },
    { key: 'supplier-notes', label: 'Notas de proveedor' },
    { key: 'sales-returns', label: 'Devoluciones de venta' },
    { key: 'layaway-payments', label: 'Abonos de apartado' },
    { key: 'sales-order-advances', label: 'Anticipos de pedido' },
    { key: 'production-orders', label: 'Órdenes de producción' },
    { key: 'customer-payments', label: 'Cobros de ventas a crédito' },
    // El espejo del cobro: acredita el IVA de una compra a crédito cuando se paga. No registra
    // el pago —eso lo hace el movimiento bancario—, solo reclasifica el impuesto.
    { key: 'purchase-payments', label: 'Pagos a proveedores (IVA acreditable)' },
    // C7 · Pagar en divisa a otro tipo de cambio que el de la compra: pérdida o utilidad cambiaria.
    { key: 'exchange-differences', label: 'Diferencias cambiarias de pagos en divisa' },
    // D7g: lo que tus clientes te retienen en las facturas pasa a impuestos a favor.
    { key: 'sale-withholdings', label: 'Retenciones de tus clientes en facturas' },
    // D7e: bonificaciones y descuentos sin devolución, con su nota de crédito timbrada.
    { key: 'sale-bonifications', label: 'Bonificaciones y descuentos a clientes' },
    // F3.1: la venta sin caja nace a crédito — Clientes contra Ventas e IVA por cobrar.
    { key: 'direct-sales', label: 'Ventas sin caja' },
] as const;

export type PostingSweepKey = (typeof POSTING_SWEEPS)[number]['key'];
