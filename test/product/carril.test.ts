import { describe, expect, it } from 'vitest';
import {
    compararPeriodos,
    diasQueAlcanza,
    diferenciasDeCampos,
    esRama,
    gruposDelCambio,
    normalizarValor,
    ventaDiaria,
} from '../../src/product/carril.js';

describe('carril · cifras', () => {
    it('compara periodos en por ciento, y sin anterior no inventa', () => {
        expect(compararPeriodos(112, 100)).toBe(12);
        expect(compararPeriodos(90, 100)).toBe(-10);
        expect(compararPeriodos(5, 0)).toBeNull();
    });

    it('venta diaria y días que alcanza', () => {
        expect(ventaDiaria(186)).toBeCloseTo(6.2);
        expect(diasQueAlcanza(72, 6.2)).toBe(11); // 11.6 → no promete el día 12
        expect(diasQueAlcanza(0, 6.2)).toBe(0);
        expect(diasQueAlcanza(-3, 6.2)).toBe(0);
        expect(diasQueAlcanza(72, 0)).toBeNull();
    });
});

describe('carril · historial', () => {
    const base = {
        name: 'AZUCAR ESTANDAR', sku: null, barcode: '', status: 'ACTIVE', categoryId: 'cat-1',
        price: { salePrice: 415, costPrice: 398, wholesalePrice: 0, minSalePrice: 0, currency: 'MXN' },
        inventoryConfig: { trackInventory: true, minStock: 0, maxStock: 0, reorderPoint: 0, unitOfMeasure: 'KG', valuationMethod: 'AVERAGE' },
        canBeSold: true, version: 13, updatedAt: '2026-12-13',
    };

    it('registra solo lo que cambió, con su etiqueta y grupo', () => {
        const despues = { ...base, price: { ...base.price, salePrice: 430 }, version: 14, updatedAt: 'otro' };
        const cambios = diferenciasDeCampos(base, despues);
        expect(cambios).toEqual([
            { ruta: 'price.salePrice', etiqueta: 'Precio de venta', grupo: 'precio', formato: 'dinero', antes: 415, despues: 430 },
        ]);
        expect(gruposDelCambio(cambios)).toEqual(['precio']);
    });

    it('vacío, nulo y ausente son lo mismo; un número como texto no es un cambio', () => {
        const despues = { ...base, sku: '', barcode: null, price: { ...base.price, salePrice: '415.00' } };
        expect(diferenciasDeCampos(base, despues)).toEqual([]);
    });

    it('sin cambios que importen, la lista sale vacía', () => {
        expect(diferenciasDeCampos(base, { ...base, version: 99, updatedAt: 'x' })).toEqual([]);
    });

    it('normaliza por formato', () => {
        expect(normalizarValor(1, 'si-no')).toBe(true);
        expect(normalizarValor('  ', 'texto')).toBeNull();
        expect(normalizarValor('12.5', 'dinero')).toBe(12.5);
    });

    it('una versión que la nube conoció mucho después es una rama', () => {
        expect(esRama({ ocurrioEn: '2026-12-13T07:52:00Z', recibidoEn: '2026-12-13T09:10:00Z' })).toBe(true);
        expect(esRama({ ocurrioEn: '2026-12-13T09:10:00Z', recibidoEn: '2026-12-13T09:10:30Z' })).toBe(false);
    });
});

describe('historial de todas las entidades (tanda 3)', () => {
    it('cada entidad dice sus propios campos', async () => {
        const { CAMPOS_DEL_HISTORIAL, diferenciasDeCampos: diff } = await import('../../src/shared/historial.js');
        const antes = { name: 'Juan', creditConfig: { creditEnabled: false, creditLimit: null, creditDays: 0 } };
        const despues = { name: 'Juan', creditConfig: { creditEnabled: true, creditLimit: 5000, creditDays: 15 } };
        const cambios = diff(antes, despues, CAMPOS_DEL_HISTORIAL.customer);
        expect(cambios.map((c) => c.ruta)).toEqual(['creditConfig.creditEnabled', 'creditConfig.creditLimit', 'creditConfig.creditDays']);
        expect(new Set(cambios.map((c) => c.grupo))).toEqual(new Set(['credito']));
    });

    it('el alta se nombra con su entidad', async () => {
        const { altaDe, esEntidadConHistorial } = await import('../../src/shared/historial.js');
        expect(altaDe('product')).toBe('Alta del producto');
        expect(altaDe('warehouse')).toBe('Alta de la bodega');
        expect(altaDe('otra')).toBe('Alta');
        expect(esEntidadConHistorial('customer')).toBe(true);
        expect(esEntidadConHistorial('toString')).toBe(false);
    });

    it('el producto sigue comparando con sus campos sin decirlos', () => {
        expect(diferenciasDeCampos({ price: { salePrice: 10 } }, { price: { salePrice: 12 } }).map((c) => c.ruta)).toEqual(['price.salePrice']);
    });
});

describe('historial de la tanda 3b', () => {
    it('el operador nunca guarda la contraseña y las listas van por cuántas son', async () => {
        const { CAMPOS_DEL_HISTORIAL, diferenciasDeCampos: diff, altaDe } = await import('../../src/shared/historial.js');
        expect(CAMPOS_DEL_HISTORIAL.operator.some((c) => /password/i.test(c.ruta))).toBe(false);
        const cambios = diff({ roleIds: ['a'], passwordHash: 'x' }, { roleIds: ['a', 'b'], passwordHash: 'y' }, CAMPOS_DEL_HISTORIAL.operator);
        expect(cambios.map((c) => [c.ruta, c.antes, c.despues])).toEqual([['roleIds.length', 1, 2]]);
        expect(altaDe('recipe')).toBe('Alta de la receta');
        expect(altaDe('user')).toBe('Alta del usuario');
    });
});

describe('receta', () => {
    it('un cambio de cantidad en los ingredientes se ve en el historial', async () => {
        const { CAMPOS_DEL_HISTORIAL, diferenciasDeCampos: diff, resumenDeIngredientes } = await import('../../src/shared/historial.js');
        const a = { ingredientes: resumenDeIngredientes([{ componentName: 'Azúcar', quantity: 2 }]) };
        const b = { ingredientes: resumenDeIngredientes([{ componentName: 'Azúcar', quantity: 2.5 }]) };
        expect(diff(a, b, CAMPOS_DEL_HISTORIAL.recipe).map((c) => c.despues)).toEqual(['Azúcar × 2.5']);
    });
});

describe('cadaCuantosDias', () => {
    it('cuenta días distintos, no tickets', async () => {
        const { cadaCuantosDias } = await import('../../src/shared/cifrasDelCarril');
        expect(cadaCuantosDias(['2026-12-01', '2026-12-01T18:00:00Z', '2026-12-07', '2026-12-13'])).toBe(6);
    });
    it('con un solo día no hay ritmo', async () => {
        const { cadaCuantosDias } = await import('../../src/shared/cifrasDelCarril');
        expect(cadaCuantosDias(['2026-12-01', '2026-12-01'])).toBeNull();
        expect(cadaCuantosDias([])).toBeNull();
    });
});

describe('cifras genéricas', () => {
    it('las siete entidades de la tanda 6 tienen historial', async () => {
        const { ENTIDADES_CON_CIFRAS_GENERICAS } = await import('../../src/shared/cifrasDelCarril');
        const { esEntidadConHistorial } = await import('../../src/shared/historial');
        expect(ENTIDADES_CON_CIFRAS_GENERICAS.every(esEntidadConHistorial)).toBe(true);
    });
});

describe('permisos del rol', () => {
    it('agrupa por app de la suite y marca los de cuidado', async () => {
        const { appDelPermiso, esPermisoDeCuidado, esPermisoDeSoloVer } = await import('../../src/role-permission/agrupacion');
        expect(appDelPermiso('purchase-order')).toBe('Compras');
        expect(appDelPermiso('pos-ticket')).toBe('Caja');
        expect(esPermisoDeCuidado('purchase.cancel')).toBe(true);
        expect(esPermisoDeCuidado('checkout.manual-price.apply')).toBe(true);
        expect(esPermisoDeCuidado('product.update_price')).toBe(true);
        expect(esPermisoDeCuidado('sales.returns.view')).toBe(false);
        expect(esPermisoDeCuidado('purchases.orders.view')).toBe(false);
        expect(esPermisoDeSoloVer('purchases.orders.view')).toBe(true);
        expect(esPermisoDeSoloVer('purchase.create')).toBe(false);
    });
});
