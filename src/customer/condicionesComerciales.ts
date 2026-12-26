/**
 * @fileoverview V1 de `plan-ventas-completa`: con qué precio y con qué plazo se le vende a un cliente.
 *
 * Tres piezas, las tres en las dos puntas (web y escritorio) y por el sync:
 *
 * - **Condiciones de pago** (`payment_terms`, sync `payment-term`): «Contado», «15 días», «30 días»…
 *   con sus días de crédito y, si se quiere, un descuento por pronto pago. Es un catálogo compartido
 *   con Compras (V-9).
 * - **Grupos de cliente** (`customer_groups`, sync `customer-group`): «Mayoreo», «Restaurantes»… con
 *   la lista de precios, la condición de pago y el tope de crédito que toman sus clientes (V-8).
 * - **Lo comercial del cliente** (`customers.price_list_id`, `group_id`, `payment_term_id`): lo
 *   propio del cliente, que gana sobre lo de su grupo. La lista de precios del cliente antes solo
 *   existía en el escritorio y no viajaba (H3, V-10).
 *
 * La cadena se resuelve en un solo lugar, `condicionesDelCliente`, igual en C#
 * (`CondicionesDelCliente.cs`): cliente → grupo → lo general.
 */
import { z } from 'zod';

// ─── Condiciones de pago ────────────────────────────────────────────────────

export const LIMITES_CONDICION_DE_PAGO = {
    MAX_NOMBRE: 80,
    MAX_DIAS: 365,
    MAX_DESCUENTO_PCT: 50,
} as const;

export const guardarCondicionDePagoSchema = z.object({
    /** Identidad en origen: la web o la computadora que la dio de alta. */
    id: z.string().uuid(),
    nombre: z.string().trim().min(1).max(LIMITES_CONDICION_DE_PAGO.MAX_NOMBRE),
    /** 0 = contado. */
    dias: z.number().int().min(0).max(LIMITES_CONDICION_DE_PAGO.MAX_DIAS),
    /** Pronto pago: si paga dentro de `diasDescuento`, se le descuenta `descuentoPct` %. Opcional. */
    descuentoPct: z.number().min(0).max(LIMITES_CONDICION_DE_PAGO.MAX_DESCUENTO_PCT).nullable().default(null),
    diasDescuento: z.number().int().min(0).max(LIMITES_CONDICION_DE_PAGO.MAX_DIAS).nullable().default(null),
    activa: z.boolean().default(true),
    /** Concurrencia optimista: la versión que se leyó. Sin ella, se da de alta. */
    version: z.number().int().min(1).optional(),
}).refine((v) => (v.descuentoPct === null) === (v.diasDescuento === null), {
    message: 'El pronto pago lleva porcentaje y días, o ninguno de los dos',
    path: ['diasDescuento'],
}).refine((v) => v.diasDescuento === null || v.diasDescuento <= v.dias, {
    message: 'Los días del pronto pago no pueden pasar de los del plazo',
    path: ['diasDescuento'],
});
export type GuardarCondicionDePagoInput = z.infer<typeof guardarCondicionDePagoSchema>;

export interface CondicionDePago {
    readonly id: string;
    readonly nombre: string;
    readonly dias: number;
    readonly descuentoPct: number | null;
    readonly diasDescuento: number | null;
    readonly activa: boolean;
    readonly version: number;
    readonly createdAt: string;
    readonly updatedAt: string;
}

/** Lo que viaja por el sync (`payment-term`): la misma forma. */
export type CondicionDePagoSyncDto = CondicionDePago;

/** Las que se dan de alta en un negocio nuevo, y las que propone la pantalla vacía. */
export const CONDICIONES_DE_PAGO_INICIALES: ReadonlyArray<{ nombre: string; dias: number }> = [
    { nombre: 'Contado', dias: 0 },
    { nombre: '15 días', dias: 15 },
    { nombre: '30 días', dias: 30 },
];

/** «Contado», «30 días», «30 días · 2 % a 10 días». */
export function textoDeCondicion(c: Pick<CondicionDePago, 'dias' | 'descuentoPct' | 'diasDescuento'>): string {
    const plazo = c.dias === 0 ? 'Contado' : c.dias === 1 ? '1 día' : `${c.dias} días`;
    if (c.descuentoPct === null || c.diasDescuento === null) return plazo;
    return `${plazo} · ${c.descuentoPct} % a ${c.diasDescuento} ${c.diasDescuento === 1 ? 'día' : 'días'}`;
}

/** El vencimiento de un documento con esta condición: la fecha más los días (en `AAAA-MM-DD`). */
export function vencimientoConCondicion(fecha: string, dias: number): string {
    const d = new Date(`${fecha.slice(0, 10)}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + dias);
    return d.toISOString().slice(0, 10);
}

// ─── Grupos de cliente ──────────────────────────────────────────────────────

export const LIMITES_GRUPO_DE_CLIENTE = {
    MAX_NOMBRE: 80,
    MAX_DESCRIPCION: 300,
    MAX_TOPE: 999_999_999,
} as const;

export const guardarGrupoDeClienteSchema = z.object({
    id: z.string().uuid(),
    nombre: z.string().trim().min(1).max(LIMITES_GRUPO_DE_CLIENTE.MAX_NOMBRE),
    descripcion: z.string().trim().max(LIMITES_GRUPO_DE_CLIENTE.MAX_DESCRIPCION).nullable().default(null),
    /** La lista de precios de sus clientes. `null` = la general. */
    priceListId: z.string().uuid().nullable().default(null),
    /** La condición de pago de sus clientes. `null` = la que diga cada cliente (o contado). */
    paymentTermId: z.string().uuid().nullable().default(null),
    /** Tope de crédito por omisión. `null` = no fija tope (manda el del cliente). */
    topeDeCredito: z.number().min(0).max(LIMITES_GRUPO_DE_CLIENTE.MAX_TOPE).nullable().default(null),
    activo: z.boolean().default(true),
    version: z.number().int().min(1).optional(),
});
export type GuardarGrupoDeClienteInput = z.infer<typeof guardarGrupoDeClienteSchema>;

export interface GrupoDeCliente {
    readonly id: string;
    readonly nombre: string;
    readonly descripcion: string | null;
    readonly priceListId: string | null;
    readonly paymentTermId: string | null;
    readonly topeDeCredito: number | null;
    readonly activo: boolean;
    readonly version: number;
    readonly createdAt: string;
    readonly updatedAt: string;
}

/** En la lista: con nombres y cuántos clientes tiene. */
export interface GrupoDeClienteResponse extends GrupoDeCliente {
    readonly priceListName: string | null;
    readonly paymentTermName: string | null;
    readonly clientes: number;
}

export type GrupoDeClienteSyncDto = GrupoDeCliente;

// ─── Lo comercial del cliente ───────────────────────────────────────────────

/** Viaja en el cliente (`CustomerResponse.comercial`), en el alta, la edición y el sync. */
export const comercialDelClienteSchema = z.object({
    priceListId: z.string().uuid().nullable().default(null),
    groupId: z.string().uuid().nullable().default(null),
    paymentTermId: z.string().uuid().nullable().default(null),
});
export type ComercialDelCliente = z.infer<typeof comercialDelClienteSchema>;

export const COMERCIAL_VACIO: ComercialDelCliente = { priceListId: null, groupId: null, paymentTermId: null };

/** De dónde salió cada valor: para que la ficha diga «del grupo Mayoreo». */
export type OrigenComercial = 'cliente' | 'grupo' | 'general';

export interface CondicionesDelCliente {
    readonly priceListId: string | null;
    readonly origenLista: OrigenComercial;
    readonly paymentTermId: string | null;
    readonly origenCondicion: OrigenComercial;
    /** Días de crédito que valen: los de la condición; sin condición, los del crédito del cliente. */
    readonly diasDeCredito: number;
    /** Tope de crédito que vale: el del cliente si lo tiene; si no, el del grupo. `null` = sin tope. */
    readonly topeDeCredito: number | null;
}

/**
 * V-8 · Lo que le toca a un cliente: **lo suyo gana; si no tiene, lo de su grupo; si tampoco, lo
 * general** (lista general, sin condición). El grupo inactivo no cuenta. Espejo en C#:
 * `Pittaj.Application/Customers/CondicionesDelCliente.cs`.
 */
export function condicionesDelCliente(
    cliente: {
        readonly comercial?: ComercialDelCliente | null;
        readonly creditConfig?: { readonly creditEnabled: boolean; readonly creditLimit: number | null; readonly creditDays: number } | null;
    },
    grupo: Pick<GrupoDeCliente, 'priceListId' | 'paymentTermId' | 'topeDeCredito' | 'activo'> | null,
    condiciones: ReadonlyArray<Pick<CondicionDePago, 'id' | 'dias'>> = [],
    /** Tanda B · La condición general de la cuenta (`sales.customers.defaultPaymentTermId`). */
    condicionGeneral: string | null = null,
): CondicionesDelCliente {
    const c = cliente.comercial ?? COMERCIAL_VACIO;
    const g = grupo?.activo ? grupo : null;

    const [priceListId, origenLista]: [string | null, OrigenComercial] =
        c.priceListId ? [c.priceListId, 'cliente'] : g?.priceListId ? [g.priceListId, 'grupo'] : [null, 'general'];
    const [paymentTermId, origenCondicion]: [string | null, OrigenComercial] =
        c.paymentTermId ? [c.paymentTermId, 'cliente'] : g?.paymentTermId ? [g.paymentTermId, 'grupo'] : [condicionGeneral, 'general'];

    const condicion = paymentTermId ? condiciones.find((x) => x.id === paymentTermId) : undefined;
    const diasDeCredito = condicion ? condicion.dias : (cliente.creditConfig?.creditDays ?? 0);

    const credito = cliente.creditConfig;
    // El tope propio solo cuenta si el cliente tiene crédito declarado; si no, manda el del grupo.
    const topeDeCredito = credito?.creditEnabled ? credito.creditLimit : (g?.topeDeCredito ?? credito?.creditLimit ?? 0);

    return { priceListId, origenLista, paymentTermId, origenCondicion, diasDeCredito, topeDeCredito };
}

/** El texto bajo el campo: «Del grupo Mayoreo», «Propia del cliente», «La general». */
export function textoDeOrigen(origen: OrigenComercial, nombreDelGrupo?: string | null): string {
    if (origen === 'cliente') return 'Propia del cliente';
    if (origen === 'grupo') return nombreDelGrupo ? `Del grupo ${nombreDelGrupo}` : 'Del grupo';
    return 'La general';
}
