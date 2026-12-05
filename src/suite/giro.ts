/**
 * @fileoverview plan-funciones (F5) · «Cuéntanos de tu negocio»: cuatro preguntas del alta que
 * encienden funciones encima de Esencial.
 * @module Contracts/Suite
 *
 * Cada pregunta enciende lo que su «sí» necesita desde el primer día; un «no» no apaga nada (Esencial
 * ya viene apagado). Las respuestas no se guardan: lo que queda es lo encendido, que se cambia en
 * Organización › Apps y funciones.
 */
import { funcionDeLaSuite, type FuncionesDelTenant } from './funciones.js';

export interface PreguntaDelGiro {
    readonly id: 'fabrica' | 'credito' | 'bodegas' | 'caduca';
    readonly pregunta: string;
    readonly si: string;
    readonly no: string;
    /** Lo que enciende un «sí». */
    readonly enciende: readonly string[];
}

export const PREGUNTAS_DEL_GIRO: readonly PreguntaDelGiro[] = [
    {
        id: 'fabrica',
        pregunta: '¿Fabricas o preparas lo que vendes?',
        si: 'Sí, con recetas (pan, comida, cosméticos…)',
        no: 'No, compro y revendo',
        enciende: ['produccion'],
    },
    {
        id: 'credito',
        pregunta: '¿Les das crédito a tus clientes?',
        si: 'Sí, me pagan después',
        no: 'No, todo de contado',
        enciende: ['ventas.credito'],
    },
    {
        id: 'bodegas',
        pregunta: '¿Guardas mercancía en más de un lugar?',
        si: 'Sí, varias bodegas o sucursales',
        no: 'No, un solo lugar',
        enciende: ['inventario.bodegas'],
    },
    {
        id: 'caduca',
        pregunta: '¿Vendes algo que caduca?',
        si: 'Sí (alimentos, medicinas…)',
        no: 'No',
        enciende: ['inventario.lotes'],
    },
];

export type RespuestasDelGiro = Partial<Record<PreguntaDelGiro['id'], boolean>>;

/** Las funciones que encienden las respuestas, en la forma de `suite.funciones`. */
export function funcionesDelGiro(respuestas: RespuestasDelGiro): FuncionesDelTenant {
    const encendidas: Record<string, boolean> = {};
    for (const p of PREGUNTAS_DEL_GIRO) if (respuestas[p.id]) for (const id of p.enciende) encendidas[id] = true;
    return encendidas;
}

/** Los nombres de lo que se enciende, para el resumen («Además: Vender a crédito»). */
export function nombresDelGiro(respuestas: RespuestasDelGiro): string[] {
    return Object.keys(funcionesDelGiro(respuestas)).map((id) => funcionDeLaSuite(id)?.nombre ?? id);
}
