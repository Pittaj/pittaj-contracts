/**
 * @fileoverview El reporte de gastos por departamento × mes (plan de Departamentos, D4).
 *
 * Espejo de `ReporteDeGastosTests.PorDepartamento` del escritorio: el mismo mes tiene que dar el
 * mismo número en las dos puntas.
 */

import { describe, it, expect } from 'vitest';
import {
    armarGastosPorDepartamento,
    armarListaDeGastos,
    type ConceptoDelReporte,
    type DepartamentoDelReporte,
    type PartidaDeGasto,
    type RenglonDeGasto,
} from '../../src/purchase/gastos';
import { getExpensesByDepartmentSchema, getExpensesSchema } from '../../src/purchase/schemas/expenses.schema';

const LUZ = 'aaaaaaaa-0000-4000-8000-000000000001';
const GAS = 'aaaaaaaa-0000-4000-8000-000000000002';
const OTROS = 'aaaaaaaa-0000-4000-8000-000000000009';
const PROD = 'dddddddd-0000-4000-8000-000000000001';
const VENTAS = 'dddddddd-0000-4000-8000-000000000002';
const BORRADO = 'dddddddd-0000-4000-8000-000000000003';
const SUC = 'eeeeeeee-0000-4000-8000-000000000001';
const OTRA = 'eeeeeeee-0000-4000-8000-000000000002';

const CONCEPTOS: ConceptoDelReporte[] = [
    { id: LUZ, name: 'Luz', ledgerAccountCode: '601-03', isSystem: false },
    { id: GAS, name: 'Gas', ledgerAccountCode: '601-04', isSystem: false },
    { id: OTROS, name: 'Otros gastos', ledgerAccountCode: '601-09', isSystem: true },
];
const DEPARTAMENTOS: DepartamentoDelReporte[] = [
    { id: PROD, name: 'Producción' },
    { id: VENTAS, name: 'Ventas' },
];
const MESES = ['2026-10', '2026-11'];

const p = (
    fecha: string,
    importe: number,
    departamentoId: string | null | undefined,
    conceptoId: string | null = LUZ,
    extra: Partial<PartidaDeGasto> = {}
): PartidaDeGasto => ({
    fecha,
    conceptoId,
    lineaId: null,
    locationId: SUC,
    importe,
    origen: 'COMPRA',
    departamentoId,
    ...extra,
});

describe('armarGastosPorDepartamento', () => {
    const partidas = [
        p('2026-10-03', 1000, PROD),
        p('2026-11-03', 1500, PROD),
        p('2026-11-04', 500, PROD, GAS),
        p('2026-10-05', 800, VENTAS),
        p('2026-11-05', 600, VENTAS, LUZ, { origen: 'CAJA' }),
        p('2026-11-06', 300, null, GAS),
        p('2026-11-07', 100, undefined, null),
        p('2026-11-08', 50, BORRADO),
        p('2026-09-30', 9999, PROD), // fuera del rango
    ];

    it('una fila por departamento, «Sin departamento» al final y con lo de un departamento que ya no existe', () => {
        const r = armarGastosPorDepartamento(partidas, MESES, DEPARTAMENTOS, CONCEPTOS);
        expect(r.filas.map((f) => f.nombre)).toEqual(['Producción', 'Ventas', 'Sin departamento']);
        expect(r.filas[0]!.importes).toEqual([1000, 2000]);
        expect(r.filas[2]!.importes).toEqual([0, 450]);
        expect(r.filas[2]!.departmentId).toBeNull();
        expect(r.totales).toEqual([1800, 3050]);
        expect(r.total).toBe(4850);
        expect(r.deCaja).toBe(600);
    });

    it('la variación, la participación y el que más subió', () => {
        const r = armarGastosPorDepartamento(partidas, MESES, DEPARTAMENTOS, CONCEPTOS);
        const prod = r.filas[0]!;
        expect(prod.cambioPercent).toBe(100);
        expect(prod.participacionPercent).toBeCloseTo(65.6, 1);
        expect(r.filas[1]!.cambioPercent).toBe(-25);
        expect(r.masSubio).toMatchObject({ departmentId: PROD, cambioPercent: 100, diferencia: 1000 });
        expect(r.sinDepartamentoUltimo).toBe(450);
        expect(r.conDepartamentoPercent).toBeCloseTo(85.2, 1);
    });

    it('el desglose por concepto de cada área, de mayor a menor, con «Otros gastos» para lo que no tiene', () => {
        const r = armarGastosPorDepartamento(partidas, MESES, DEPARTAMENTOS, CONCEPTOS);
        expect(r.filas[0]!.conceptos).toEqual([
            { conceptId: LUZ, nombre: 'Luz', importes: [1000, 1500] },
            { conceptId: GAS, nombre: 'Gas', importes: [0, 500] },
        ]);
        expect(r.filas[2]!.conceptos.map((c) => c.nombre)).toEqual(['Gas', 'Otros gastos', 'Luz']);
        expect(r.conceptosSinDepartamento).toEqual(['Gas', 'Otros gastos', 'Luz']);
    });

    it('filtra por concepto y por sucursal', () => {
        const soloGas = armarGastosPorDepartamento(partidas, MESES, DEPARTAMENTOS, CONCEPTOS, { expenseConceptId: GAS });
        expect(soloGas.total).toBe(800);
        const sinConcepto = armarGastosPorDepartamento(partidas, MESES, DEPARTAMENTOS, CONCEPTOS, { expenseConceptId: 'NONE' });
        expect(sinConcepto.total).toBe(100);
        const otra = armarGastosPorDepartamento(
            [...partidas, p('2026-11-01', 70, VENTAS, LUZ, { locationId: OTRA })],
            MESES,
            DEPARTAMENTOS,
            CONCEPTOS,
            { locationId: OTRA }
        );
        expect(otra.filas).toHaveLength(1);
        expect(otra.total).toBe(70);
    });

    it('sin partidas: sin filas y sin «el que más subió»', () => {
        const r = armarGastosPorDepartamento([], MESES, DEPARTAMENTOS, CONCEPTOS);
        expect(r.filas).toEqual([]);
        expect(r.masSubio).toBeNull();
        expect(r.conDepartamentoPercent).toBe(0);
    });
});

describe('la lista de gastos filtra por departamento', () => {
    const renglon = (purchaseId: string, departamentoId?: string | null): RenglonDeGasto => ({
        purchaseId,
        purchaseNumber: purchaseId,
        status: 'RECEIVED',
        fecha: '2026-11-03',
        supplierId: null,
        supplierName: null,
        locationId: SUC,
        hasCfdi: false,
        dueDate: null,
        total: 100,
        notas: null,
        pagado: 0,
        conceptoId: LUZ,
        lineaId: null,
        base: 100,
        departamentoId,
    } as RenglonDeGasto);
    const renglones = [renglon('A', PROD), renglon('B', VENTAS), renglon('C', null), renglon('D')];

    it('un departamento, o NONE para lo que no tiene', () => {
        const hoy = new Date('2026-11-28T12:00:00Z');
        expect(armarListaDeGastos(renglones, { departmentId: PROD }, hoy).items.map((f) => f.id)).toEqual(['A']);
        expect(armarListaDeGastos(renglones, { departmentId: 'NONE' }, hoy).items.map((f) => f.id).sort()).toEqual(['C', 'D']);
    });

    it('los schemas aceptan el filtro', () => {
        expect(getExpensesSchema.parse({ desde: '2026-11', departmentId: 'NONE' }).departmentId).toBe('NONE');
        expect(getExpensesByDepartmentSchema.safeParse({ desde: '2026-10', hasta: '2026-11', expenseConceptId: GAS }).success).toBe(true);
    });
});
