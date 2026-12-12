/**
 * @fileoverview I1 · IM-6 e IM-7: lo que cambia del impuesto del catálogo según **dónde** y **quién**
 * vende. Una sola regla para la caja de la nube, el apartado y el escritorio (I3).
 * @module contracts/tax
 *
 * - **IM-6 · Frontera.** Si la empresa está inscrita en el estímulo y la sucursal está en la región
 *   (norte o sur), lo que lleva IVA 16 % se cobra al 8 %. El producto no cambia.
 * - **IM-7 · IEPS de la empresa.** El catálogo dice qué IEPS lleva el producto; la empresa dice por
 *   qué clases lo causa (`companies.ieps_categorias`). Si la empresa **declaró** sus clases y la del
 *   producto no está, el IEPS va dentro del precio y no se desglosa: el renglón sale sin IEPS.
 *
 *   ⚠️ Una empresa **sin clases declaradas** cobra lo que dice el catálogo, como antes de I1. Leerlo
 *   como «no causa IEPS» le quitaría el IEPS de golpe a todo negocio que nunca llenó ese dato. La
 *   pregunta llega con I2 (encender un IEPS pregunta qué empresas lo causan).
 */
import { impuestoDeLaLey } from './impuestosDeLaLey.js';

/** Regiones del estímulo fiscal de IVA (decretos DOF 28-12-2018 norte y 30-12-2020 sur). */
export const REGIONES_FRONTERIZAS = ['NORTE', 'SUR'] as const;
export type RegionFronteriza = (typeof REGIONES_FRONTERIZAS)[number];

/** Lo que la venta sabe de quién y dónde vende. */
export interface ContextoFiscalDeLaVenta {
    /** `companies.estimulo_frontera` de la empresa de la sucursal. */
    readonly estimuloFrontera: boolean;
    /** `locations.region_fronteriza` de la sucursal (null = no está en la frontera). */
    readonly regionFronteriza: string | null;
    /** `companies.ieps_categorias` (A, B, …). Vacío = la empresa no lo ha dicho. */
    readonly iepsCategorias: readonly string[];
}

/** La parte del impuesto del catálogo que esta regla puede cambiar. */
export interface ImpuestoParaVender {
    readonly kind: string;
    readonly rate: number;
    readonly satFactor: string | null;
    readonly ieps?: { readonly rate: number; readonly factor: 'Tasa' | 'Cuota'; readonly categoria?: string | null } | null;
}

/** Tasa del IVA de la frontera: la del catálogo de la ley, no un número suelto. */
export const TASA_IVA_FRONTERA = impuestoDeLaLey('iva.8.frontera')!.tasaOCuota;

const casi = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** La sucursal de esta empresa vende con el IVA de la frontera. */
export function vendeConIvaDeFrontera(contexto: Pick<ContextoFiscalDeLaVenta, 'estimuloFrontera' | 'regionFronteriza'>): boolean {
    const region = (contexto.regionFronteriza ?? '').trim().toUpperCase();
    return contexto.estimuloFrontera && (REGIONES_FRONTERIZAS as readonly string[]).includes(region);
}

/** La empresa causa el IEPS de esta clase (IM-7). Sin clases declaradas o sin clase: sí. */
export function empresaCausaIeps(iepsCategorias: readonly string[], categoria: string | null | undefined): boolean {
    const clase = (categoria ?? '').trim().toUpperCase();
    if (iepsCategorias.length === 0 || !clase) return true;
    return iepsCategorias.some((c) => c.trim().toUpperCase() === clase);
}

/**
 * El impuesto del catálogo, ajustado a la venta. Devuelve el mismo objeto si nada cambia, así quien
 * llama puede seguir usando los demás campos del suyo.
 */
export function ajustarImpuestoAlVender<T extends ImpuestoParaVender>(impuesto: T, contexto: ContextoFiscalDeLaVenta | null): T {
    if (!contexto) return impuesto;
    let ajustado = impuesto;
    const factor = (impuesto.satFactor ?? '').trim().toLowerCase();
    // El IVA siempre es por tasa: un impuesto viejo sin factor capturado cuenta como «Tasa».
    if (impuesto.kind === 'IVA' && (factor === 'tasa' || factor === '') && casi(impuesto.rate, 0.16) && vendeConIvaDeFrontera(contexto)) {
        ajustado = { ...ajustado, rate: TASA_IVA_FRONTERA };
    }
    if (impuesto.ieps && !empresaCausaIeps(contexto.iepsCategorias, impuesto.ieps.categoria)) {
        ajustado = { ...ajustado, ieps: null };
    }
    return ajustado;
}

/** I2 · Respuesta de `POST /api/taxes/:id/unir`. */
export interface UnirImpuestoResponse {
    readonly especialId: string;
    readonly deLaLeyId: string;
    readonly clave: string;
    /** Productos que pasaron al de la ley. */
    readonly productos: number;
    readonly heredoPredeterminado: boolean;
}

/** I2 · Respuesta de `GET /api/taxes/:id/productos` (aviso al apagar, IM-8). */
export interface ProductosConImpuestoResponse {
    readonly taxId: string;
    readonly productos: number;
}
