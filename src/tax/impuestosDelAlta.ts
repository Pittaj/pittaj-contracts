/**
 * @fileoverview I2 · Las dos preguntas de impuestos de «Cuéntanos de tu negocio».
 * @module contracts/tax
 *
 * - **¿Vendes algo con IEPS?** Las clases que marque son las que causa su empresa (IM-7) y sus IEPS
 *   de la ley nacen **encendidos** (IM-5 dice que ningún IEPS viene encendido de fábrica: aquí el
 *   negocio lo pidió).
 * - **¿Está en la frontera?** Inscribe la empresa en el estímulo y pone la región a la sucursal del
 *   alta (IM-6).
 *
 * Lo aplica `POST /api/onboarding/complete` (campo `impuestos`). Todo se cambia después en la ficha de
 * la empresa y en Organización › Impuestos.
 */
import { z } from 'zod';
import { CATEGORIAS_DE_IEPS, type CategoriaDeIeps } from './iepsDeLaLey.js';
import { REGIONES_FRONTERIZAS } from './impuestoAlVender.js';

/** Lo que más vende con IEPS un comercio, en sus palabras. */
export const IEPS_DEL_ALTA: ReadonlyArray<{ readonly clase: CategoriaDeIeps; readonly texto: string }> = [
    { clase: 'G', texto: 'Refrescos y bebidas con azúcar' },
    { clase: 'J', texto: 'Botanas, dulces y pan dulce' },
    { clase: 'A', texto: 'Cerveza, vinos o licores' },
    { clase: 'C', texto: 'Cigarros' },
    { clase: 'F', texto: 'Bebidas energizantes' },
];

export const impuestosDelAltaSchema = z.object({
    iepsCategorias: z.array(z.enum(CATEGORIAS_DE_IEPS)).max(9).default([]),
    regionFronteriza: z.enum(REGIONES_FRONTERIZAS).nullable().default(null),
});

export type ImpuestosDelAlta = z.infer<typeof impuestosDelAltaSchema>;
