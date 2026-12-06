/**
 * @fileoverview Monedas y tipos de cambio (multimoneda, Etapa 3; C7 de Compras).
 *
 * Los libros van **en pesos** (la contabilidad en México se lleva en moneda nacional). Una compra,
 * una orden o un pago en dólares guardan su moneda y su importe original, y se convierten al tipo
 * de cambio **de su fecha**. Esta es la tabla de donde sale ese tipo de cambio: uno por moneda y por
 * día, capturado por el negocio (el FIX del DOF, o el que le dio su banco).
 *
 * Un tipo de cambio es un valor que se declara, no una cantidad acumulada: sí se guarda.
 */
import { z } from 'zod';

/** La moneda de los libros. Su tipo de cambio es 1, siempre, y no se captura. */
export const MONEDA_BASE = 'MXN';

/** Las que se ofrecen primero. Cualquier otra de tres letras (ISO 4217) también vale. */
export const MONEDAS_COMUNES: ReadonlyArray<{ readonly codigo: string; readonly nombre: string }> = [
    { codigo: 'USD', nombre: 'Dólar estadounidense' },
    { codigo: 'EUR', nombre: 'Euro' },
    { codigo: 'CAD', nombre: 'Dólar canadiense' },
    { codigo: 'GBP', nombre: 'Libra esterlina' },
    { codigo: 'JPY', nombre: 'Yen japonés' },
    { codigo: 'CNY', nombre: 'Yuan chino' },
];

export function nombreDeMoneda(codigo: string): string {
    if (codigo === MONEDA_BASE) return 'Peso mexicano';
    return MONEDAS_COMUNES.find((m) => m.codigo === codigo)?.nombre ?? codigo;
}

const codigoDeMoneda = z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .pipe(z.string().regex(/^[A-Z]{3}$/, 'Moneda con tres letras: USD, EUR…'));

export const guardarTipoDeCambioSchema = z
    .object({
        /** Identidad en origen. */
        id: z.string().uuid(),
        currency: codigoDeMoneda.refine((v) => v !== MONEDA_BASE, 'El peso no lleva tipo de cambio: vale 1.'),
        /** El día al que aplica (AAAA-MM-DD). */
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha AAAA-MM-DD'),
        /** Pesos por una unidad de la moneda. Hasta 6 decimales, como el DOF. */
        rate: z.number().positive('El tipo de cambio va en positivo').max(1_000_000),
        /** «FIX del DOF», «el de BBVA»… */
        source: z.string().trim().max(60).nullish(),
        /** Para editar: la versión que se leyó. */
        version: z.number().int().min(1).optional(),
    })
    .strict();
export type GuardarTipoDeCambioInput = z.infer<typeof guardarTipoDeCambioSchema>;

export const getTiposDeCambioSchema = z
    .object({
        currency: codigoDeMoneda.optional(),
        desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        hasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    })
    .strict();
export type GetTiposDeCambioQuery = z.infer<typeof getTiposDeCambioSchema>;

export interface TipoDeCambioResponse {
    readonly id: string;
    readonly currency: string;
    readonly date: string;
    readonly rate: number;
    readonly source: string | null;
    readonly version: number;
    readonly updatedAt: string;
}

/** Lo que viaja por el sync (`exchange-rate`, tier frío). */
export interface TipoDeCambioSyncDto {
    readonly id: string;
    readonly currency: string;
    readonly date: string;
    readonly rate: number;
    readonly source: string | null;
    readonly version: number;
    readonly createdAt: string;
    readonly updatedAt: string;
}

/** Redondeo del tipo de cambio: 6 decimales (el DOF publica 4; los bancos, hasta 6). */
export function redondearTipoDeCambio(rate: number): number {
    return Math.round(rate * 1_000_000) / 1_000_000;
}

/**
 * El tipo de cambio que aplica a una moneda en una fecha: el capturado ese día o, si no hay, **el
 * último anterior** (el fin de semana usa el del viernes). Null si nunca se capturó uno antes de esa
 * fecha: la pantalla lo pide en vez de inventarlo. El peso vale 1 siempre.
 * Espejo C#: `TiposDeCambio.Al`.
 */
export function tipoDeCambioAl(
    tipos: ReadonlyArray<Pick<TipoDeCambioResponse, 'currency' | 'date' | 'rate'>>,
    currency: string,
    fecha: string,
): { readonly rate: number; readonly date: string } | null {
    const moneda = currency.trim().toUpperCase();
    if (moneda === MONEDA_BASE) return { rate: 1, date: fecha };
    let mejor: { rate: number; date: string } | null = null;
    for (const t of tipos) {
        if (t.currency !== moneda || t.date > fecha) continue;
        if (!mejor || t.date > mejor.date) mejor = { rate: t.rate, date: t.date };
    }
    return mejor;
}

/** Un importe en otra moneda, en pesos, a 2 decimales. */
export function aPesos(importe: number, rate: number): number {
    return Math.round(importe * rate * 100) / 100;
}

/**
 * C7 · Pagar en divisa una compra en divisa. La compra se registró en pesos al tipo de cambio de su
 * fecha; el pago sale en pesos al del día del pago. Lo que baja la deuda es lo que esos dólares
 * valían **en la compra**; lo demás es la diferencia cambiaria: pérdida si el dólar subió (+),
 * utilidad si bajó (−). Así Proveedores queda en cero. Espejo C#: `TiposDeCambio.Diferencia`.
 */
export function diferenciaCambiaria(input: {
    readonly importeEnDivisa: number;
    readonly tcDeLaCompra: number;
    readonly tcDelPago: number;
}): { readonly aLaDeuda: number; readonly pagadoEnPesos: number; readonly diferencia: number } {
    const aLaDeuda = aPesos(input.importeEnDivisa, input.tcDeLaCompra);
    const pagadoEnPesos = aPesos(input.importeEnDivisa, input.tcDelPago);
    return { aLaDeuda, pagadoEnPesos, diferencia: Math.round((pagadoEnPesos - aLaDeuda) * 100) / 100 };
}

/** Las monedas que el negocio ya usa (las que tienen algún tipo de cambio), en orden alfabético. */
export function monedasEnUso(tipos: ReadonlyArray<Pick<TipoDeCambioResponse, 'currency'>>): string[] {
    return [...new Set(tipos.map((t) => t.currency))].sort();
}
