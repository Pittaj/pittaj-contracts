/**
 * @fileoverview Listas de precio por proveedor (Etapa 3 del roadmap, C7).
 *
 * El **precio pactado** de un producto con un proveedor: lo que acordaron, sin IVA, por unidad base
 * del producto, más la clave con la que el proveedor lo conoce. Es un valor que se declara (no se
 * acumula), así que sí se guarda.
 *
 * Al pedir o comprar, el renglón toma el precio pactado con ESE proveedor; sin él, el costo del
 * producto, como siempre. Lo que de verdad se debe sigue saliendo de la compra (A′).
 */
import { z } from 'zod';

export const guardarPrecioDeProveedorSchema = z
    .object({
        /** Identidad en origen: la web o la computadora que lo da de alta. */
        id: z.string().uuid(),
        supplierId: z.string().uuid(),
        productId: z.string().uuid(),
        /** Sin IVA, por unidad base del producto. */
        unitCost: z.number().min(0).max(99_999_999),
        /** Cómo lo llama el proveedor en su catálogo o su factura. */
        supplierCode: z.string().trim().max(60).nullish(),
        notes: z.string().trim().max(300).nullish(),
        /** false = ya no se tiene pactado (se conserva el registro para el sync). */
        active: z.boolean().default(true),
        /** Para editar: la versión que se leyó. Omitida al crear. */
        version: z.number().int().min(1).optional(),
    })
    .strict();
export type GuardarPrecioDeProveedorInput = z.infer<typeof guardarPrecioDeProveedorSchema>;

export const getPreciosDeProveedorSchema = z.object({
    supplierId: z.string().uuid().optional(),
    productId: z.string().uuid().optional(),
    incluirInactivos: z.coerce.boolean().optional(),
});

export interface PrecioDeProveedorResponse {
    readonly id: string;
    readonly supplierId: string;
    readonly supplierName: string | null;
    readonly productId: string;
    readonly productName: string | null;
    readonly productCode: string | null;
    readonly unitCost: number;
    readonly supplierCode: string | null;
    readonly notes: string | null;
    readonly active: boolean;
    readonly version: number;
    readonly updatedAt: string;
}

/** Lo que viaja por el sync. */
export interface PrecioDeProveedorSyncDto {
    readonly id: string;
    readonly supplierId: string;
    readonly productId: string;
    readonly unitCost: number;
    readonly supplierCode: string | null;
    readonly notes: string | null;
    readonly active: boolean;
    readonly version: number;
    readonly createdAt: string;
    readonly updatedAt: string;
}

/**
 * El costo con el que nace un renglón de orden o de compra: el pactado con ese proveedor si lo hay
 * (activo), o el costo del producto. Espejo C#: `PreciosDeProveedor.CostoParaElRenglon`.
 */
export function costoParaElRenglon(
    precios: readonly { readonly supplierId: string; readonly productId: string; readonly unitCost: number; readonly active: boolean }[],
    supplierId: string | null | undefined,
    productId: string,
    costoDelProducto: number,
): { costo: number; pactado: boolean } {
    const p = supplierId ? precios.find((x) => x.active && x.supplierId === supplierId && x.productId === productId) : undefined;
    return p ? { costo: p.unitCost, pactado: true } : { costo: costoDelProducto, pactado: false };
}
