/** plan-funciones · F0: el catálogo de funciones, Esencial y las capas. */
import { describe, expect, it } from 'vitest';
import {
    APP_IDS,
    APPS_DE_LA_SUITE,
    APPS_SIEMPRE_VISIBLES,
    CLAVES_DE_MODULO,
    FUNCIONES_DE_LA_SUITE,
    IDS_DE_FUNCION,
    MODULOS_APAGADOS_EN_BANCOS_SENCILLO,
    aplicarPerfil,
    appVisible,
    estadoDeLasFunciones,
    funcionDelModulo,
    funcionEncendida,
    funcionesDelTenantSchema,
    moduloVisible,
    resolverVisibilidad,
    visibilidadSchema,
    type Visibilidad,
} from '../../src/suite/index.js';

const NADA: Visibilidad = { apps: {}, modulos: {} };

const visibles = (v: Visibilidad) =>
    APPS_DE_LA_SUITE.flatMap((a) => a.modulos.filter((m) => moduloVisible(v, a.id, m.ruta)).map((m) => `${a.id}/${m.ruta}`));

describe('el catálogo de funciones', () => {
    it('los ids son únicos y cada función nombra módulos del catálogo o una app', () => {
        expect(new Set(IDS_DE_FUNCION).size).toBe(IDS_DE_FUNCION.length);
        for (const f of FUNCIONES_DE_LA_SUITE) {
            expect(APP_IDS).toContain(f.appId);
            if (f.app) expect(f.modulos).toEqual([]);
            else expect(f.modulos.length).toBeGreaterThan(0);
            for (const k of f.modulos) expect(CLAVES_DE_MODULO).toContain(k);
        }
    });

    it('ningún módulo está en dos funciones (FU-2), y ninguno de una app-función está en otra', () => {
        const vistos = new Map<string, string>();
        const appsFuncion = FUNCIONES_DE_LA_SUITE.flatMap((f) => (f.app ? [f.app] : []));
        for (const f of FUNCIONES_DE_LA_SUITE) {
            for (const k of f.modulos) {
                expect(vistos.get(k), `${k} está en ${vistos.get(k)} y en ${f.id}`).toBeUndefined();
                vistos.set(k, f.id);
                expect(appsFuncion).not.toContain(k.split('/')[0]);
            }
        }
    });

    it('Organización no es una app-función: siempre se ve', () => {
        for (const f of FUNCIONES_DE_LA_SUITE) if (f.app) expect(APPS_SIEMPRE_VISIBLES).not.toContain(f.app);
    });

    it('funcionDelModulo encuentra la función, y nada para lo de Esencial', () => {
        expect(funcionDelModulo('inventario/traspasos')?.id).toBe('inventario.bodegas');
        expect(funcionDelModulo('produccion/recetas')?.id).toBe('produccion');
        expect(funcionDelModulo('inventario/existencias')).toBeUndefined();
    });

    it('Bancos sencillo es Pagos programados + Conciliación', () => {
        expect([...MODULOS_APAGADOS_EN_BANCOS_SENCILLO].sort()).toEqual(
            ['bancos/por-pagar', 'bancos/calendario', 'bancos/flujo', 'bancos/conciliacion', 'bancos/conciliacion/reglas', 'bancos/reportes/comisiones'].sort(),
        );
    });

    it('lo guardado se valida contra el catálogo', () => {
        expect(funcionesDelTenantSchema.safeParse({ 'ventas.credito': true }).success).toBe(true);
        expect(funcionesDelTenantSchema.safeParse({ 'ventas.fiado': true }).success).toBe(false);
    });
});

describe('Esencial', () => {
    const v = aplicarPerfil(NADA, 'ESENCIAL');

    it('es una lista válida que solo apaga', () => {
        expect(visibilidadSchema.safeParse(v).success).toBe(true);
        expect([...Object.values(v.apps), ...Object.values(v.modulos)].every((x) => x === false)).toBe(true);
    });

    it('deja 71 de los 180 módulos a la vista (las órdenes de compra, apagadas: OC-10; tipos de cliente fuera: V-8; tanda E: sin Método de costeo, con General en Contabilidad y Fiscal, sin Historial de facturación)', () => {
        expect(CLAVES_DE_MODULO.length).toBe(180);
        expect(visibles(v).length).toBe(71);
    });

    it('apaga Producción y Contabilidad enteras, y ninguna otra app', () => {
        const apagadas = APP_IDS.filter((a) => v.apps[a] === false);
        expect(apagadas).toEqual(['produccion', 'contabilidad']);
    });

    it('deja lo del mostrador: vender, cobrar, existencias, compras y facturas; las órdenes de compra no', () => {
        expect(moduloVisible(v, 'compras', 'ordenes-de-compra')).toBe(false);
        for (const k of ['caja/vender', 'caja/cierre', 'inventario/existencias', 'inventario/ajustes', 'compras/ordenes', 'compras/pagos/cxp', 'ventas/facturas', 'fiscal/emitidos', 'bancos/cuentas', 'org/usuarios']) {
            const [app, ...r] = k.split('/');
            expect(moduloVisible(v, app!, r.join('/')), k).toBe(true);
        }
    });

    it('todas las funciones salen apagadas', () => {
        for (const id of IDS_DE_FUNCION) expect(funcionEncendida(v, id), id).toBe(false);
    });
});

describe('las capas (FU-4)', () => {
    it('una función encendida vuelve a enseñar lo que Esencial apagó', () => {
        const v = resolverVisibilidad(NADA, 'ESENCIAL', { 'inventario.bodegas': true, produccion: true });
        expect(moduloVisible(v, 'inventario', 'traspasos')).toBe(true);
        expect(moduloVisible(v, 'produccion', 'recetas')).toBe(true);
        expect(moduloVisible(v, 'inventario', 'etiquetas')).toBe(false);
        expect(visibles(v).length).toBe(71 + 2 + 10);
    });

    it('una función apagada apaga sobre Todo encendido', () => {
        const v = resolverVisibilidad(NADA, 'TODO', { 'ventas.credito': false });
        expect(moduloVisible(v, 'ventas', 'cobranza/cxc')).toBe(false);
        expect(moduloVisible(v, 'ventas', 'cotizaciones')).toBe(true);
    });

    it('nunca enciende lo que la plataforma apagó', () => {
        const plataforma: Visibilidad = { apps: { contabilidad: false }, modulos: { 'fiscal/descarga': false } };
        const v = resolverVisibilidad(plataforma, 'ESENCIAL', { contabilidad: true, 'fiscal.descarga': true });
        expect(moduloVisible(v, 'contabilidad', 'polizas')).toBe(false);
        expect(moduloVisible(v, 'fiscal', 'descarga')).toBe(false);
        expect(moduloVisible(v, 'fiscal', 'buzon')).toBe(true);
        const estado = estadoDeLasFunciones(plataforma, v, { contabilidad: true });
        expect(estado.find((e) => e.id === 'contabilidad')).toMatchObject({ disponible: false, encendida: false, tocadaPorElCliente: true });
        expect(estado.find((e) => e.id === 'fiscal.descarga')).toMatchObject({ disponible: true, encendida: true });
    });

    it('sin funciones, el perfil tal cual; ids desconocidos se ignoran', () => {
        const conPerfil = aplicarPerfil(NADA, 'ESENCIAL');
        expect(resolverVisibilidad(NADA, 'ESENCIAL', null)).toEqual(conPerfil);
        expect(resolverVisibilidad(NADA, 'ESENCIAL', { 'no.existe': true })).toEqual(conPerfil);
    });

    it('OPERAR se conserva como estaba: Todo menos Bancos sencillo (FU-1)', () => {
        const v = aplicarPerfil(NADA, 'OPERAR');
        expect(Object.keys(v.modulos).sort()).toEqual([...MODULOS_APAGADOS_EN_BANCOS_SENCILLO].sort());
        expect(funcionEncendida(v, 'bancos.conciliacion')).toBe(false);
        expect(funcionEncendida(v, 'inventario.bodegas')).toBe(true);
    });
});

describe('el soporte fuerza funciones (F6)', () => {
    it('forzarFuncion enciende o apaga solo esa función', async () => {
        const { forzarFuncion, copiarFuncion } = await import('../../src/suite/index.js');
        const esencial = aplicarPerfil(NADA, 'ESENCIAL');
        const v = forzarFuncion(esencial, 'inventario.bodegas', true);
        expect(funcionEncendida(v, 'inventario.bodegas')).toBe(true);
        expect(funcionEncendida(v, 'inventario.lotes')).toBe(false);
        const apagada = forzarFuncion(NADA, 'produccion', false);
        expect(appVisible(apagada, 'produccion')).toBe(false);
        expect(funcionEncendida(copiarFuncion(apagada, NADA, 'produccion'), 'produccion')).toBe(true);
    });
});
