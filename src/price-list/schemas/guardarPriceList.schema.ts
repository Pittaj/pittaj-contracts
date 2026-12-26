/**
 * @fileoverview Tanda C de la auditoría de pantallas · escribir una lista de precios desde la web.
 *
 * Hasta aquí la lista nacía solo en el escritorio y la nube era de solo lectura, contra el mandato
 * de paridad. Ahora la web la crea y la edita con `PUT /api/price-lists/:id`: el id lo genera quien
 * escribe (identidad en origen, como el escritorio), `baseVersion` es la versión que se editó
 * (`null` al crearla) y la nube rechaza con 409 si alguien la cambió antes. El escritorio la recibe
 * por el pull de siempre (`price-list`).
 *
 * Mismas reglas que el dominio del escritorio (`Pittaj.Domain/PriceList`): por fórmula exige
 * fórmula; la vigencia final no va antes que la inicial; la predeterminada no se desactiva.
 */
import { z } from 'zod';

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Fecha ISO').nullable();

export const priceListItemInputSchema = z.object({
    id: z.string().uuid(),
    productId: z.string().uuid(),
    price: z.number().min(0),
    /** null = precio base; 2 o más = escalón por volumen. */
    minQty: z.number().int().min(2).nullable(),
    unit: z.string().max(30).nullable(),
}).strict();

export const priceListFormulaInputSchema = z.object({
    base: z.enum(['COST', 'BASE_PRICE']),
    operation: z.enum(['MARKUP_PERCENT', 'DISCOUNT_PERCENT', 'MARGIN']),
    value: z.number(),
}).strict();

export const guardarPriceListSchema = z
    .object({
        /** La versión que se editó; null al crearla. */
        baseVersion: z.number().int().min(1).nullable(),
        name: z.string().trim().min(2).max(60),
        currency: z.string().trim().min(3).max(5).default('MXN'),
        isDefault: z.boolean().default(false),
        locationId: z.string().uuid().nullable().default(null),
        status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
        mode: z.enum(['EXPLICIT', 'FORMULA']),
        formula: priceListFormulaInputSchema.nullable().default(null),
        validFrom: fecha.default(null),
        validTo: fecha.default(null),
        items: z.array(priceListItemInputSchema).max(5000).default([]),
    })
    .strict()
    .superRefine((v, ctx) => {
        for (const m of erroresDeLaLista(v)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: m.mensaje, path: [m.campo] });
    });

export type GuardarPriceListRequest = z.infer<typeof guardarPriceListSchema>;

/** Lo que no deja guardar una lista. Espejo de las reglas del dominio del escritorio. */
export function erroresDeLaLista(v: {
    mode: 'EXPLICIT' | 'FORMULA';
    formula: { operation: string; value: number } | null;
    validFrom: string | null;
    validTo: string | null;
    isDefault: boolean;
    status: 'ACTIVE' | 'INACTIVE';
    items: { productId: string; minQty: number | null; unit: string | null }[];
}): { campo: string; mensaje: string }[] {
    const fuera: { campo: string; mensaje: string }[] = [];
    if (v.mode === 'FORMULA' && !v.formula) fuera.push({ campo: 'formula', mensaje: 'Una lista por fórmula requiere definir la fórmula.' });
    if (v.mode === 'FORMULA' && v.formula) {
        if (v.formula.value < 0) fuera.push({ campo: 'formula', mensaje: 'El porcentaje de la fórmula no puede ser negativo.' });
        if (v.formula.operation !== 'MARKUP_PERCENT' && v.formula.value >= 100)
            fuera.push({ campo: 'formula', mensaje: 'Un descuento o un margen tiene que ser menor que 100 %.' });
    }
    if (v.validFrom && v.validTo && v.validTo.slice(0, 10) < v.validFrom.slice(0, 10))
        fuera.push({ campo: 'validTo', mensaje: 'La vigencia final no puede ser anterior a la inicial.' });
    if (v.isDefault && v.status === 'INACTIVE')
        fuera.push({ campo: 'status', mensaje: 'Una lista inactiva no puede ser la predeterminada.' });
    if (v.mode === 'EXPLICIT') {
        const vistos = new Set<string>();
        for (const i of v.items) {
            const k = `${i.productId}|${i.minQty ?? ''}|${i.unit ?? ''}`;
            if (vistos.has(k)) {
                fuera.push({ campo: 'items', mensaje: 'Un producto repite el mismo escalón: deja un solo precio por cantidad.' });
                break;
            }
            vistos.add(k);
        }
    }
    return fuera;
}
