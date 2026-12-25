import { describe, it, expect } from 'vitest';
import { pendienteDeDevolver, problemaParaDevolver, RESOLUCIONES_DE_CAJA, RETURN_RESOLUTIONS } from '../../src/sales-return/index.js';

const remision = (devuelto = 0, status = 'ACTIVE') => ({
    deliveryNumber: 'REM-00003',
    status,
    lines: [{ id: 'l1', productName: 'Tornillo', quantity: 5, devuelto }],
});

describe('V7 · devolver contra una remisión', () => {
    it('ACCOUNT existe pero no se elige en la caja', () => {
        expect(RETURN_RESOLUTIONS).toContain('ACCOUNT');
        expect(RESOLUCIONES_DE_CAJA).not.toContain('ACCOUNT');
    });

    it('se devuelve hasta lo remitido menos lo ya devuelto', () => {
        expect(pendienteDeDevolver(remision(2).lines[0])).toBe(3);
        expect(problemaParaDevolver(remision(2), [{ deliveryLineId: 'l1', quantity: 3 }])).toBeNull();
        expect(problemaParaDevolver(remision(2), [{ deliveryLineId: 'l1', quantity: 4 }])).toBe('De Tornillo solo se pueden devolver 3.');
        expect(problemaParaDevolver(remision(5), [{ deliveryLineId: 'l1', quantity: 1 }])).toBe('De Tornillo ya se devolvió todo.');
    });

    it('ni de una remisión cancelada ni sin cantidades ni con renglones ajenos', () => {
        expect(problemaParaDevolver(remision(0, 'CANCELLED'), [{ deliveryLineId: 'l1', quantity: 1 }])).toMatch(/cancelada/);
        expect(problemaParaDevolver(remision(), [{ deliveryLineId: 'l1', quantity: 0 }])).toMatch(/al menos un renglón/);
        expect(problemaParaDevolver(remision(), [{ deliveryLineId: 'otro', quantity: 1 }])).toMatch(/no es de esta remisión/);
    });
});
