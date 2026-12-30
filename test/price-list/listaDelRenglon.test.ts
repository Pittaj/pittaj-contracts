import { describe, it, expect } from 'vitest';
import { listaQueExplicaElPrecio, textoDeLaListaDelRenglon } from '../../src/price-list/listaDelRenglon';

describe('Punto 33 · la lista que explica el precio', () => {
    it('la del cliente y la de la sucursal sí explican el precio', () => {
        expect(listaQueExplicaElPrecio({ source: 'CUSTOMER_LIST', priceListId: 'l1', priceListName: ' Mayoreo ' }))
            .toEqual({ priceListId: 'l1', priceListName: 'Mayoreo' });
        expect(listaQueExplicaElPrecio({ source: 'LOCATION_LIST', priceListId: 'l2', priceListName: 'Norte' }).priceListName)
            .toBe('Norte');
    });

    it('la general, el precio del producto y una lista sin nombre no dicen nada', () => {
        expect(listaQueExplicaElPrecio({ source: 'DEFAULT_LIST', priceListId: 'g', priceListName: 'General' }).priceListName).toBeNull();
        expect(listaQueExplicaElPrecio({ source: 'BASE_PRICE', priceListId: null, priceListName: null }).priceListId).toBeNull();
        expect(listaQueExplicaElPrecio({ source: 'CUSTOMER_LIST', priceListId: 'x', priceListName: '  ' }).priceListId).toBeNull();
        expect(listaQueExplicaElPrecio(null).priceListName).toBeNull();
    });

    it('el texto del ticket', () => {
        expect(textoDeLaListaDelRenglon('Mayoreo')).toBe('Lista Mayoreo');
        expect(textoDeLaListaDelRenglon(null)).toBeNull();
        expect(textoDeLaListaDelRenglon(' ')).toBeNull();
    });
});
