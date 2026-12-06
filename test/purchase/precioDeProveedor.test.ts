import { describe, expect, it } from 'vitest';
import { costoParaElRenglon, guardarPrecioDeProveedorSchema } from '../../src/purchase/precioDeProveedor.js';

/** Los mismos casos que `PreciosDeProveedorTests` en el escritorio. */
describe('precio pactado con el proveedor', () => {
    const precios = [
        { supplierId: 'valle', productId: 'arroz', unitCost: 190, active: true },
        { supplierId: 'valle', productId: 'frijol', unitCost: 30, active: false },
    ];

    it('con ese proveedor manda lo pactado', () => {
        expect(costoParaElRenglon(precios, 'valle', 'arroz', 200)).toEqual({ costo: 190, pactado: true });
    });

    it('sin pactado, inactivo, otro proveedor o sin proveedor: el costo del producto', () => {
        expect(costoParaElRenglon(precios, 'valle', 'frijol', 32)).toEqual({ costo: 32, pactado: false });
        expect(costoParaElRenglon(precios, 'otro', 'arroz', 200)).toEqual({ costo: 200, pactado: false });
        expect(costoParaElRenglon(precios, null, 'arroz', 200)).toEqual({ costo: 200, pactado: false });
    });

    it('el precio no puede ser negativo', () => {
        const base = { id: '00000000-0000-4000-8000-000000000001', supplierId: '00000000-0000-4000-8000-000000000002', productId: '00000000-0000-4000-8000-000000000003' };
        expect(guardarPrecioDeProveedorSchema.safeParse({ ...base, unitCost: -1 }).success).toBe(false);
        expect(guardarPrecioDeProveedorSchema.safeParse({ ...base, unitCost: 0 }).success).toBe(true);
    });
});
