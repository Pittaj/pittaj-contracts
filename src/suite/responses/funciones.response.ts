/**
 * @fileoverview plan-funciones · Qué funciones tiene encendidas el negocio, y por qué.
 * @module Contracts/Suite
 */

import type { Visibilidad } from '../schemas/visibilidad.schema.js';
import { FUNCIONES_DE_LA_SUITE, funcionEncendida, type FuncionesDelTenant } from '../funciones.js';
import { funcionDisponible, type PerfilDeUso } from '../perfiles.js';

export interface EstadoDeFuncion {
    readonly id: string;
    /** Lo que resulta: se ve o no. */
    readonly encendida: boolean;
    /** false: la plataforma la apagó; sale «No disponible» y no se puede encender (FU-4). */
    readonly disponible: boolean;
    /** El cliente la tocó (no sigue a su punto de partida). */
    readonly tocadaPorElCliente: boolean;
}

/**
 * GET /api/suite/funciones — para Organización › Apps y funciones y la tarjeta de cada app.
 * Con `modo` `personalizado` el soporte puso la lista a mano: la página se enseña sin interruptores.
 */
export interface FuncionesResponse {
    readonly perfil: PerfilDeUso | null;
    readonly modo: 'predeterminado' | 'personalizado';
    readonly funciones: readonly EstadoDeFuncion[];
}

/**
 * GET /api/suite/funciones/:id/vivo — FU-7: lo que sigue abierto antes de apagarla, con el texto ya
 * escrito («Tienes 3 traspasos en camino»). Vacío: se apaga sin preguntar.
 */
export interface DatosVivosDeFuncionResponse {
    readonly id: string;
    readonly avisos: readonly string[];
}

/** El estado de cada función, a partir de las capas y de la visibilidad que resultó. */
export function estadoDeLasFunciones(
    plataforma: Visibilidad,
    efectiva: Visibilidad,
    funciones: FuncionesDelTenant | null | undefined,
): EstadoDeFuncion[] {
    return FUNCIONES_DE_LA_SUITE.map((f) => {
        const disponible = funcionDisponible(plataforma, f.id);
        return {
            id: f.id,
            encendida: disponible && funcionEncendida(efectiva, f.id),
            disponible,
            tocadaPorElCliente: funciones?.[f.id] !== undefined,
        };
    });
}
