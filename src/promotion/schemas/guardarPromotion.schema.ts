/**
 * @fileoverview Tanda C de la auditoría de pantallas · escribir una promoción desde la web.
 *
 * Igual que la lista de precios: `PUT /api/promotions/:id` con el id generado en origen y
 * `baseVersion` (null al crearla); 409 si alguien la cambió antes. Mismas reglas que el dominio del
 * escritorio (`Pittaj.Domain/Promotion.Validate`).
 */
import { z } from 'zod';

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Fecha ISO').nullable();

export const guardarPromotionSchema = z
    .object({
        baseVersion: z.number().int().min(1).nullable(),
        name: z.string().trim().min(2).max(60),
        status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
        type: z.enum(['PERCENT', 'AMOUNT', 'NXM', 'SPECIAL_PRICE']),
        scope: z.enum(['PRODUCT', 'CATEGORY', 'TICKET']),
        scopeTargetId: z.string().uuid().nullable().default(null),
        percent: z.number().nullable().default(null),
        amount: z.number().nullable().default(null),
        buyQuantity: z.number().int().nullable().default(null),
        payQuantity: z.number().int().nullable().default(null),
        specialPrice: z.number().nullable().default(null),
        startDate: fecha.default(null),
        endDate: fecha.default(null),
        priority: z.number().int().min(0).max(1000).default(0),
    })
    .strict()
    .superRefine((v, ctx) => {
        for (const m of erroresDeLaPromocion(v)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: m.mensaje, path: [m.campo] });
    });

export type GuardarPromotionRequest = z.infer<typeof guardarPromotionSchema>;

type Promo = Pick<GuardarPromotionRequest,
    'type' | 'scope' | 'scopeTargetId' | 'percent' | 'amount' | 'buyQuantity' | 'payQuantity' | 'specialPrice' | 'startDate' | 'endDate'>;

/** Lo que no deja guardar una promoción. Espejo de `Promotion.Validate` del escritorio. */
export function erroresDeLaPromocion(v: Promo): { campo: string; mensaje: string }[] {
    const fuera: { campo: string; mensaje: string }[] = [];
    if (v.scope === 'TICKET') {
        if (v.type !== 'PERCENT' && v.type !== 'AMOUNT')
            fuera.push({ campo: 'type', mensaje: 'Una promoción a todo el ticket solo puede ser porcentaje o monto.' });
    } else if (!v.scopeTargetId) {
        fuera.push({ campo: 'scopeTargetId', mensaje: v.scope === 'PRODUCT' ? 'Elige el producto.' : 'Elige la categoría.' });
    }
    switch (v.type) {
        case 'PERCENT':
            if (v.percent == null || v.percent <= 0 || v.percent > 100) fuera.push({ campo: 'percent', mensaje: 'El porcentaje va de más de 0 a 100.' });
            break;
        case 'AMOUNT':
            if (v.amount == null || v.amount <= 0) fuera.push({ campo: 'amount', mensaje: 'El monto tiene que ser mayor que 0.' });
            break;
        case 'NXM':
            if (v.buyQuantity == null || v.payQuantity == null || v.buyQuantity <= v.payQuantity || v.payQuantity < 0)
                fuera.push({ campo: 'buyQuantity', mensaje: 'Lleva N y paga M, con N mayor que M (por ejemplo, lleva 2 paga 1).' });
            break;
        case 'SPECIAL_PRICE':
            if (v.specialPrice == null || v.specialPrice < 0) fuera.push({ campo: 'specialPrice', mensaje: 'Pon el precio especial.' });
            break;
    }
    if (v.startDate && v.endDate && v.endDate.slice(0, 10) < v.startDate.slice(0, 10))
        fuera.push({ campo: 'endDate', mensaje: 'La fecha de fin no puede ser anterior a la de inicio.' });
    return fuera;
}

/** Solo el parámetro del tipo elegido viaja; los demás van en null (así lo guarda el escritorio). */
export function limpiarParametrosDePromocion<T extends Promo>(v: T): T {
    return {
        ...v,
        scopeTargetId: v.scope === 'TICKET' ? null : v.scopeTargetId,
        percent: v.type === 'PERCENT' ? v.percent : null,
        amount: v.type === 'AMOUNT' ? v.amount : null,
        buyQuantity: v.type === 'NXM' ? v.buyQuantity : null,
        payQuantity: v.type === 'NXM' ? v.payQuantity : null,
        specialPrice: v.type === 'SPECIAL_PRICE' ? v.specialPrice : null,
    };
}
