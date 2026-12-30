/**
 * @fileoverview Punto 33 de P-011 · Qué lista explica el precio de un renglón de venta.
 *
 * El ticket dice «Lista Mayoreo» junto al precio cuando ese precio salió de una lista que no es la
 * de todos: la del cliente (o su grupo) o la de la sucursal. La lista general y el precio del
 * producto no explican nada —son el precio de siempre— y un precio manual no sale de ninguna lista.
 * Gemelo en el escritorio: `PriceResolution.ListaQueExplica` (Pittaj.Application/PriceLists).
 *
 * @module Contracts/PriceList
 */

import type { ResolvePriceResponse } from './responses/ResolvePriceResponse.js';

/** La lista que se congela en el renglón. Los dos nulos = ninguna. */
export interface ListaDelRenglon {
    readonly priceListId: string | null;
    readonly priceListName: string | null;
}

export const SIN_LISTA: ListaDelRenglon = { priceListId: null, priceListName: null };

/** De una resolución de precio, la lista que explica el precio (o ninguna). */
export function listaQueExplicaElPrecio(
    r: Pick<ResolvePriceResponse, 'source' | 'priceListId' | 'priceListName'> | null | undefined
): ListaDelRenglon {
    if (!r || (r.source !== 'CUSTOMER_LIST' && r.source !== 'LOCATION_LIST')) return SIN_LISTA;
    if (!r.priceListName?.trim()) return SIN_LISTA;
    return { priceListId: r.priceListId ?? null, priceListName: r.priceListName.trim().slice(0, 100) };
}

/** Lo que dice el ticket debajo del renglón: «Lista Mayoreo», o null si no hay. */
export function textoDeLaListaDelRenglon(priceListName: string | null | undefined): string | null {
    const n = priceListName?.trim();
    return n ? `Lista ${n}` : null;
}
