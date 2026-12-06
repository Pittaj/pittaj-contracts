import { describe, expect, it } from 'vitest';
import { repartoDeAnticipos } from '../../src/purchase/cuentasPorPagar.js';

/** C7 · Los mismos casos que `RepartoDeAnticiposTests` en el escritorio. */
describe('reparto de anticipos de una orden', () => {
    const anticipos = [{ paymentId: 'viejo', sinAplicar: 3000 }, { paymentId: 'nuevo', sinAplicar: 2000 }];

    it('del más viejo al más nuevo, hasta lo que se debe', () => {
        expect(repartoDeAnticipos(anticipos, 4000)).toEqual([{ paymentId: 'viejo', amount: 3000 }, { paymentId: 'nuevo', amount: 1000 }]);
    });

    it('si el anticipo alcanza, sobra para la siguiente entrega', () => {
        expect(repartoDeAnticipos(anticipos, 1200.5)).toEqual([{ paymentId: 'viejo', amount: 1200.5 }]);
    });

    it('nunca más de lo entregado', () => {
        expect(repartoDeAnticipos(anticipos, 9000)).toEqual([{ paymentId: 'viejo', amount: 3000 }, { paymentId: 'nuevo', amount: 2000 }]);
    });

    it('sin deuda o sin anticipo, nada', () => {
        expect(repartoDeAnticipos(anticipos, 0)).toEqual([]);
        expect(repartoDeAnticipos([{ paymentId: 'x', sinAplicar: 0 }], 500)).toEqual([]);
    });
});
