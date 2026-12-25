/**
 * @fileoverview V3 de plan-ventas-completa · La lista de Cotizaciones y la de Pedidos, con sus cifras,
 * y el correo de la cotización o el pedido al cliente.
 *
 * Una sola tabla (`sales_orders`, V-1) y dos listas: la cotización es la fila que nació `COT-` y el
 * pedido la que tiene fecha de aceptación (o nació pedido directo). La cotización aceptada aparece en
 * las dos: en Cotizaciones como «Aceptada», en Pedidos con su estado de surtido.
 */
import { z } from 'zod';
import type { SalesOrderResponse } from '../responses/SalesOrderResponse.js';

/** Las pestañas. Cada una es una pregunta del día, no un estado de la tabla. */
export const VISTAS_DE_COTIZACIONES = ['vigentes', 'vencidas', 'aceptadas', 'canceladas', 'todas'] as const;
export const VISTAS_DE_PEDIDOS = ['por-surtir', 'surtidos', 'cerrados', 'cancelados', 'todos'] as const;
export const VISTAS_DE_LA_LISTA = [
    'cot-vigentes', 'cot-vencidas', 'cot-aceptadas', 'cot-canceladas', 'cot-todas',
    'ped-por-surtir', 'ped-surtidos', 'ped-cerrados', 'ped-cancelados', 'ped-todos',
] as const satisfies readonly (`cot-${(typeof VISTAS_DE_COTIZACIONES)[number]}` | `ped-${(typeof VISTAS_DE_PEDIDOS)[number]}`)[];
export type VistaDeLaLista = (typeof VISTAS_DE_LA_LISTA)[number];

/** Una cotización «por vencer» es la vigente a la que le quedan estos días o menos. */
export const DIAS_POR_VENCER = 3;

export const listaDePedidosSchema = z.object({
    vista: z.enum(VISTAS_DE_LA_LISTA),
    /** Folio (de cotización o de pedido) o nombre del cliente. */
    search: z.string().trim().max(100).optional(),
    customerId: z.string().uuid().optional(),
    offset: z.coerce.number().int().min(0).optional().default(0),
    limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});
export type ListaDePedidosQuery = z.infer<typeof listaDePedidosSchema>;

/** El renglón de la lista: el pedido con el nombre de su cliente. */
export interface PedidoDeLaLista extends SalesOrderResponse {
    readonly customerName: string | null;
}

/** Las cifras de arriba. Se cuentan sobre todo el negocio, no sobre la pestaña. */
export interface CifrasDeCotizacionesYPedidos {
    readonly cotizacionesVigentes: number;
    readonly cotizacionesPorVencer: number;
    readonly cotizacionesVencidas: number;
    /** Lo que suman las cotizaciones vigentes: lo que está «en la mesa». */
    readonly importeCotizado: number;
    readonly pedidosPorSurtir: number;
    /** Lo que suman los pedidos por surtir: lo que ya se comprometió y no ha salido. */
    readonly importePorSurtir: number;
    /** Pedidos abiertos con anticipo: dinero recibido de algo que todavía no se entrega. */
    readonly pedidosConAnticipo: number;
    readonly anticiposRecibidos: number;
}

export interface ListaDePedidosResponse {
    readonly items: PedidoDeLaLista[];
    readonly total: number;
    readonly cifras: CifrasDeCotizacionesYPedidos;
}

/** POST /api/sales-orders/:id/email — la cotización o el pedido al cliente, en el cuerpo del correo. */
export const emailSalesOrderSchema = z.object({
    to: z.string().trim().email('Escribe un correo válido'),
    mensaje: z.string().trim().max(1000).nullable().optional(),
    /**
     * V8 · El PDF de la cotización o del pedido, en base64, armado por la punta que lo manda
     * (`armarDocumentoDeVentaImpreso`). La nube no genera PDF: si no viene, el correo sale sin él.
     */
    pdf: z.string().max(4_000_000, 'El PDF es demasiado grande para mandarlo por correo').regex(/^[A-Za-z0-9+/=]+$/, 'El PDF no viene en base64').optional(),
});
export type EmailSalesOrderInput = z.infer<typeof emailSalesOrderSchema>;
