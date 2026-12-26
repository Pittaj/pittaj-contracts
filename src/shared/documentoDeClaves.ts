/**
 * @fileoverview Un documento de configuración como claves del canal de settings (`tenant_settings`).
 * @module Contracts/Shared/DocumentoDeClaves
 *
 * Inventario (`inventory.*`) y Producción (`production.*`) escribieron cada uno su traducción; Ventas
 * y Compras (tanda B de la auditoría de pantallas, 2026-12-26) la comparten desde aquí. El documento
 * es un objeto de secciones, cada sección un `z.object(...).default({})`, y cada campo viaja como
 * `<prefijo><sección>.<campo>` con su valor en JSON. Lo que falte, no sea JSON o no valide toma su
 * valor por omisión **campo por campo**: un escritorio viejo que no conoce un campo nuevo no rompe el
 * documento, y una clave rota no tira la configuración entera.
 *
 * `legadas` permite que un campo use una clave que ya existía con otro nombre (en Compras,
 * `purchases.cfdi-tolerance`, que se usa desde 2026-09): así no hay que migrar nada.
 *
 * El escritorio espeja la misma regla en `DocumentoDeClaves.cs`.
 */
import type { z } from 'zod';

type Secciones = z.ZodObject<Record<string, z.ZodDefault<z.AnyZodObject>>>;

export interface DocumentoDeClaves<T> {
    readonly prefijo: string;
    /** Todas las claves que escribe el documento, en orden. */
    readonly claves: readonly string[];
    /** `sales.quotes.validityDays` y similares (o la clave legada, si el campo tiene una). */
    clave(seccion: string, campo: string): string;
    /** El documento → claves → valor JSON. Lo vacío se escribe `null`, para que borrar también viaje. */
    aClaves(doc: T): Record<string, string>;
    /** Las claves → el documento, campo por campo. */
    deClaves(claves: Readonly<Record<string, string | null | undefined>>): T;
}

export function documentoDeClaves<S extends Secciones>(
    schema: S,
    prefijo: string,
    legadas: Readonly<Record<string, string>> = {},
): DocumentoDeClaves<z.infer<S>> {
    const secciones = Object.keys(schema.shape);
    const formaDe = (s: string): z.ZodRawShape => schema.shape[s]!._def.innerType.shape;
    const clave = (s: string, c: string): string => legadas[`${s}.${c}`] ?? `${prefijo}${s}.${c}`;
    const claves = secciones.flatMap((s) => Object.keys(formaDe(s)).map((c) => clave(s, c)));

    return {
        prefijo,
        claves,
        clave,
        aClaves(doc) {
            const out: Record<string, string> = {};
            for (const s of secciones) {
                const valores = (doc as Record<string, Record<string, unknown>>)[s] ?? {};
                for (const c of Object.keys(formaDe(s))) out[clave(s, c)] = JSON.stringify(valores[c] ?? null);
            }
            return out;
        },
        deClaves(entrada) {
            const crudo: Record<string, Record<string, unknown>> = {};
            for (const s of secciones) {
                const valores: Record<string, unknown> = {};
                for (const [c, tipo] of Object.entries(formaDe(s))) {
                    const texto = entrada[clave(s, c)];
                    if (texto == null) continue;
                    let valor: unknown;
                    try {
                        valor = JSON.parse(texto);
                    } catch {
                        continue;
                    }
                    if (valor === null) continue;
                    if ((tipo as z.ZodTypeAny).safeParse(valor).success) valores[c] = valor;
                }
                crudo[s] = valores;
            }
            return schema.parse(crudo) as z.infer<S>;
        },
    };
}
