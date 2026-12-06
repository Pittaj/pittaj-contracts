/**
 * @fileoverview D4 · Los perfiles de uso: cómo va a usar Pittaj un negocio.
 * @module Contracts/Suite
 *
 * Se pregunta en el alta («¿Cómo vas a usar Pittaj?») y se cambia después desde Configuración, sin
 * borrar nada: un perfil solo decide **qué se ve**. Es un preajuste de la visibilidad de la suite
 * (`Visibilidad`), con la misma forma de lista de lo apagado.
 *
 * Cómo se combina con los otros niveles (lo resuelve la nube en `GET /api/suite/visibilidad`):
 *
 * 1. Si el backoffice le puso al negocio una lista **personalizada**, esa manda, entera.
 * 2. Si no, se parte del **predeterminado de la plataforma** y el perfil **solo apaga** más cosas:
 *    nunca enciende lo que la plataforma ocultó (lo que no está en la beta no se anuncia).
 *
 * Un negocio sin perfil (los que existían antes de D4) ve lo de siempre: el predeterminado.
 *
 * **plan-funciones (F0):** se suman `ESENCIAL` (el punto de partida de los negocios nuevos: todas
 * las funciones apagadas) y `TODO` (nada apagado). `OPERAR` se queda para los negocios que ya lo
 * tienen (FU-1: a nadie se le esconde nada), pero ya no se ofrece: es `TODO` con Bancos sencillo.
 * Encima del perfil van las funciones que el cliente encendió o apagó (`resolverVisibilidad`).
 *
 * `DESPACHO` llega con D6, la cuenta de despacho: ofrecerlo antes sería prometer algo que no existe.
 *
 * Plan: docs `producto/plan-despachos-y-solo-libros.md` § D4.
 */
import type { Visibilidad } from './schemas/visibilidad.schema.js';
import { claveDeModulo, type AppId } from './catalogo.js';
import {
    IDS_DE_FUNCION,
    MODULOS_APAGADOS_EN_BANCOS_SENCILLO,
    funcionDeLaSuite,
    visibilidadDeFunciones,
    type FuncionesDelTenant,
} from './funciones.js';

export const PERFILES_DE_USO = ['ESENCIAL', 'TODO', 'OPERAR', 'SOLO_LIBROS'] as const;
export type PerfilDeUso = (typeof PERFILES_DE_USO)[number];

/** Los que se ofrecen al elegir (`OPERAR` solo se conserva para quien ya lo tiene). */
export const PERFILES_OFRECIDOS: readonly PerfilDeUso[] = ['ESENCIAL', 'TODO', 'SOLO_LIBROS'];

/** El punto de partida de un negocio nuevo que no contestó (FU-1). */
export const PERFIL_DE_UN_NEGOCIO_NUEVO: PerfilDeUso = 'ESENCIAL';

/** La clave en `tenant_settings`. No sincronizable: el escritorio lee la visibilidad ya resuelta. */
export const CLAVE_DEL_PERFIL_DE_USO = 'suite.perfil';

export const PERFIL_DE_USO_INFO: Record<PerfilDeUso, { readonly nombre: string; readonly descripcion: string }> = {
    ESENCIAL: {
        nombre: 'Esencial',
        descripcion: 'Vender, comprar y llevar tu inventario. Lo demás, cuando lo necesites.',
    },
    TODO: {
        nombre: 'Todo encendido',
        descripcion: 'Cada app con todas sus funciones.',
    },
    OPERAR: {
        nombre: 'Vender y operar mi negocio',
        descripcion: 'Caja, inventario, compras y ventas, con Bancos en su versión sencilla y tu contabilidad al día.',
    },
    SOLO_LIBROS: {
        nombre: 'Solo llevar mis libros',
        descripcion:
            'Ya vendes con otro sistema (o no vendes en mostrador): descargas tus CFDI, concilias el banco y ves tus impuestos.',
    },
};

/**
 * *Solo libros* no opera mostrador ni almacén: se apaga lo que vende, mueve existencias o
 * produce, y lo que en Ventas y Compras solo sirve a eso. Queda lo fiscal y contable: facturas y
 * cobranza, gastos y cuentas por pagar, el Buzón de CFDI, Bancos completo (el contador concilia) y
 * Contabilidad.
 */
const APPS_APAGADAS_EN_SOLO_LIBROS: readonly AppId[] = ['caja', 'tpv', 'inventario', 'produccion'];

const MODULOS_APAGADOS_EN_SOLO_LIBROS: readonly string[] = [
    ...['cotizaciones', 'pedidos', 'remisiones', 'devoluciones', 'listas-precios', 'promociones', 'reportes/por-producto'].map(
        (r) => claveDeModulo('ventas', r),
    ),
    ...['reabastecimiento', 'solicitudes', 'cotizaciones', 'ordenes-de-compra', 'ordenes', 'recepciones', 'devoluciones', 'productos', 'reportes/por-producto'].map(
        (r) => claveDeModulo('compras', r),
    ),
    claveDeModulo('contabilidad', 'inventario'),
];

/** Lo que apaga el perfil, en la forma de `Visibilidad` (solo claves en `false`). */
export function visibilidadDelPerfil(perfil: PerfilDeUso): Visibilidad {
    const apagar = (claves: readonly string[]) => Object.fromEntries(claves.map((k) => [k, false]));
    switch (perfil) {
        case 'ESENCIAL':
            return visibilidadDeFunciones(IDS_DE_FUNCION, false);
        case 'TODO':
            return { apps: {}, modulos: {} };
        case 'OPERAR':
            return { apps: {}, modulos: apagar(MODULOS_APAGADOS_EN_BANCOS_SENCILLO) };
        case 'SOLO_LIBROS':
            return { apps: apagar(APPS_APAGADAS_EN_SOLO_LIBROS), modulos: apagar(MODULOS_APAGADOS_EN_SOLO_LIBROS) };
    }
}

/**
 * El predeterminado de la plataforma con el perfil encima. El perfil **solo apaga**: una clave que
 * la plataforma dejó en `false` sigue en `false` aunque el perfil no la mencione, y una que el
 * perfil apaga queda en `false` aunque la plataforma la hubiera encendido de forma explícita.
 */
export function aplicarPerfil(base: Visibilidad, perfil: PerfilDeUso | null | undefined): Visibilidad {
    if (!perfil) return base;
    const p = visibilidadDelPerfil(perfil);
    return {
        apps: { ...base.apps, ...p.apps },
        modulos: { ...base.modulos, ...p.modulos },
    };
}

export const esPerfilDeUso = (v: unknown): v is PerfilDeUso =>
    typeof v === 'string' && (PERFILES_DE_USO as readonly string[]).includes(v);

/**
 * plan-funciones · FU-4, las capas de abajo arriba (gana la de más arriba):
 *
 * 1. lo que enciende la **plataforma** (`plataforma`);
 * 2. el **perfil**, que solo apaga (`aplicarPerfil`);
 * 3. las **funciones del cliente**: una en `true` enciende lo que el perfil apagó, una en `false`
 *    apaga más. **Nunca enciende lo que la plataforma apagó.**
 *
 * La capa 4 (el backoffice en modo personalizado) no pasa por aquí: sustituye la lista entera.
 */
export function resolverVisibilidad(
    plataforma: Visibilidad,
    perfil: PerfilDeUso | null | undefined,
    funciones: FuncionesDelTenant | null | undefined,
): Visibilidad {
    const v = aplicarPerfil(plataforma, perfil);
    if (!funciones || Object.keys(funciones).length === 0) return v;
    const apps: Record<string, boolean> = { ...v.apps };
    const modulos: Record<string, boolean> = { ...v.modulos };
    for (const [id, encendida] of Object.entries(funciones)) {
        const f = funcionDeLaSuite(id);
        if (!f) continue;
        if (f.app) {
            if (!encendida) apps[f.app] = false;
            else if (plataforma.apps[f.app] !== false) delete apps[f.app];
        }
        for (const k of f.modulos) {
            if (!encendida) modulos[k] = false;
            else if (plataforma.modulos[k] !== false) delete modulos[k];
        }
    }
    return { apps, modulos };
}

/** ¿La plataforma deja usar esta función? Si no, sale «No disponible» y no se puede encender. */
export function funcionDisponible(plataforma: Visibilidad, id: string): boolean {
    const f = funcionDeLaSuite(id);
    if (!f) return false;
    if (f.app) return plataforma.apps[f.app] !== false;
    if (plataforma.apps[f.appId] === false) return false;
    return f.modulos.some((k) => plataforma.apps[k.split('/')[0]!] !== false && plataforma.modulos[k] !== false);
}
