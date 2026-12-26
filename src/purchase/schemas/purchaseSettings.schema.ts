/**
 * @fileoverview Configuración de Compras de la cuenta (tanda B de la auditoría de pantallas, 2026-12-26).
 * @module Contracts/Purchase/Schemas/PurchaseSettings
 *
 * Viaja como claves `purchases.<sección>.<campo>` de `tenant_settings`, el canal que ya llevaba
 * `purchases.cfdi-tolerance` entre la nube y el escritorio sin red (último en escribir gana, **por
 * clave**). Esa clave conserva su nombre: es `cfdi.roundingTolerance` del documento.
 *
 * Por omisión todo vale lo que valía antes de que existiera la página — nadie nota nada hasta que lo
 * cambia:
 * - `receiving.defaultWarehouseId`: la bodega que propone una compra nueva para recibir. Nula = la
 *   que ya proponía cada pantalla.
 * - `receiving.overReceiptPercent`: cuánto se puede recibir **de más** contra una orden de compra, en
 *   % de lo pedido por renglón. Nulo = sin límite (lo de antes); 0 = ni una pieza de más.
 * - `orders.requireForInventory`: una compra de mercancía (`INVENTORY`) capturada a mano tiene que
 *   salir de una orden. No aplica a gastos ni activos, ni a lo que convierte el Buzón de CFDI (el
 *   comprobante ya prueba la compra), ni a lo que sube el sync (se decidió en el origen).
 * - `cfdi.roundingTolerance`: la tolerancia de redondeo entre una compra y su CFDI, en pesos ($1).
 *
 * La traducción es {@link CLAVES_DE_COMPRAS}; el escritorio la espeja en `ConfiguracionDeCompras.cs`.
 */
import { z } from 'zod';
import { documentoDeClaves } from '../../shared/documentoDeClaves.js';
import { CFDI_TOLERANCE_DEFAULT } from '../cfdiImport.js';

export const purchaseSettingsSchema = z.object({
    receiving: z
        .object({
            /** La bodega de llegada predeterminada. Nula = la que proponga la pantalla. */
            defaultWarehouseId: z.string().uuid().nullish(),
            /** % de lo pedido que se acepta recibir de más contra una orden. Nulo = sin límite. */
            overReceiptPercent: z.number().min(0).max(100).nullish(),
        })
        .default({}),
    orders: z
        .object({
            /** Una compra de mercancía capturada a mano tiene que salir de una orden. */
            requireForInventory: z.boolean().default(false),
        })
        .default({}),
    cfdi: z
        .object({
            /** Pesos de diferencia entre la compra y su CFDI que se ofrecen como «Registrar ajuste». */
            roundingTolerance: z.number().min(0).max(1000).default(CFDI_TOLERANCE_DEFAULT),
        })
        .default({}),
});

/** PUT /api/purchase-settings — el documento entero (se guarda solo lo que cambió). */
export const updatePurchaseSettingsSchema = purchaseSettingsSchema;

export type PurchaseSettings = z.infer<typeof purchaseSettingsSchema>;
export type UpdatePurchaseSettingsRequest = z.input<typeof updatePurchaseSettingsSchema>;

/** GET /api/purchase-settings. `updatedAt` = la clave más reciente. */
export interface PurchaseSettingsResponse extends PurchaseSettings {
    readonly updatedAt: string | null;
}

export const PURCHASE_SETTINGS_PREFIX = 'purchases.';

export const PURCHASE_SETTINGS_DEFAULT: PurchaseSettings = purchaseSettingsSchema.parse({});

/** La traducción documento ↔ claves `purchases.*` (con la clave legada de la tolerancia). */
export const CLAVES_DE_COMPRAS = documentoDeClaves(purchaseSettingsSchema, PURCHASE_SETTINGS_PREFIX, {
    'cfdi.roundingTolerance': 'purchases.cfdi-tolerance',
});

// ── Las dos reglas que la configuración enciende ─────────────────────────────────────────────

/**
 * ¿Se puede capturar esta compra sin orden? Solo la mercancía capturada a mano la exige, y solo si la
 * cuenta lo pidió. Espejo en `ConfiguracionDeCompras.cs`.
 */
export function compraSinOrdenPermitida(
    settings: Pick<PurchaseSettings, 'orders'>,
    compra: { readonly kind: string; readonly purchaseOrderId?: string | null },
): boolean {
    if (!settings.orders.requireForInventory) return true;
    if (compra.kind !== 'INVENTORY') return true;
    return !!compra.purchaseOrderId;
}

export const MENSAJE_COMPRA_SIN_ORDEN =
    'Las compras de mercancía salen de una orden de compra (Configuración general de Compras). Recíbela desde su orden.';

/** Un renglón de la orden con lo que ya es compra, en unidad base (de `avanceDeLaOrden`). */
export interface RenglonParaExceso {
    readonly purchaseOrderLineId: string;
    readonly nombre: string;
    readonly pedido: number;
    readonly comprado: number;
}

/** Un renglón que se quiere recibir contra la orden, en unidad base. */
export interface RecepcionContraOrden {
    readonly purchaseOrderLineId: string;
    readonly cantidadBase: number;
}

/** Un renglón que se pasa: cuánto se permitía y cuánto quedaría. */
export interface ExcesoAlRecibir {
    readonly purchaseOrderLineId: string;
    readonly nombre: string;
    readonly permitido: number;
    readonly quedaria: number;
}

/**
 * Los renglones que, con esta recepción, pasarían de lo pedido más la tolerancia. Vacío = se puede.
 * Sin tolerancia configurada (`null`) nunca hay exceso. La cuenta es en unidad base y por renglón de la
 * orden: lo comprado antes (por otras compras de la orden) más lo de ahora contra pedido × (1 + %).
 */
export function excesosAlRecibir(
    overReceiptPercent: number | null | undefined,
    renglones: readonly RenglonParaExceso[],
    recepcion: readonly RecepcionContraOrden[],
): ExcesoAlRecibir[] {
    if (overReceiptPercent == null) return [];
    const r4 = (n: number) => Math.round((n + Number.EPSILON) * 10000) / 10000;
    const ahora = new Map<string, number>();
    for (const l of recepcion) ahora.set(l.purchaseOrderLineId, (ahora.get(l.purchaseOrderLineId) ?? 0) + l.cantidadBase);
    const out: ExcesoAlRecibir[] = [];
    for (const r of renglones) {
        const nuevo = ahora.get(r.purchaseOrderLineId);
        if (!nuevo) continue;
        const permitido = r4(r.pedido * (1 + overReceiptPercent / 100));
        const quedaria = r4(r.comprado + nuevo);
        if (quedaria > permitido + 1e-9) out.push({ purchaseOrderLineId: r.purchaseOrderLineId, nombre: r.nombre, permitido, quedaria });
    }
    return out;
}

/** «Tornillo: la orden admite 110 y quedarían 120.» */
export function mensajeDeExceso(excesos: readonly ExcesoAlRecibir[]): string {
    const partes = excesos.map((e) => `${e.nombre}: la orden admite ${e.permitido} y quedarían ${e.quedaria}`);
    return `Se recibe más de lo pedido. ${partes.join('; ')}. Cambia la tolerancia en Configuración general de Compras o ajusta la orden.`;
}
