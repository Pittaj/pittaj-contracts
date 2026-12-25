/**
 * @fileoverview Las funciones de la suite: lo que un negocio enciende o apaga, con nombre de negocio.
 * @module Contracts/Suite
 *
 * Un negocio nuevo empieza con **Esencial** (el perfil `ESENCIAL`): lo que todo negocio necesita
 * para operar. El resto de la suite está agrupado en funciones —«Varias bodegas», «Vender a
 * crédito»— que agrupan módulos del catálogo (o una app entera, como Producción). El cliente nunca
 * ve una clave de módulo: ve funciones.
 *
 * Una clave de módulo pertenece **a lo más a una** función (lo vigila una prueba); lo que no es de
 * ninguna es de Esencial y no se puede apagar por esta vía.
 *
 * **Las funciones no se cobran** (FU-13): Pittaj cobra por operación, en todas las apps, sin
 * importar cuántas funciones haya encendidas. Encender o apagar una nunca cambia lo que se paga.
 *
 * Plan: docs `producto/plan-funciones.md`.
 */
import type { Visibilidad } from './schemas/visibilidad.schema.js';
import { appDeLaSuite, claveDeModulo, type AppId } from './catalogo.js';

export interface FuncionDeLaSuite {
    /** `<app>.<nombre>` o, para una app entera, el id de la app. Se guarda: no se renombra. */
    readonly id: string;
    /** Lo que ve el cliente: «Varias bodegas». */
    readonly nombre: string;
    /** La app donde se enseña (en Apps y funciones y en la Configuración de esa app). */
    readonly appId: AppId;
    /** Una línea: qué agrega. */
    readonly descripcion: string;
    /** «Te sirve si…»: para la guía y para decidir sin leer la descripción. */
    readonly teSirveSi: string;
    /** Las claves `<appId>/<ruta>` que enciende. Vacío cuando la función es la app entera. */
    readonly modulos: readonly string[];
    /** Si la función es una app entera (Producción, Contabilidad), su id. */
    readonly app?: AppId;
}

const m = claveDeModulo;

export const FUNCIONES_DE_LA_SUITE: readonly FuncionDeLaSuite[] = [
    // ── Caja ──
    {
        id: 'caja.apartados',
        nombre: 'Apartados',
        appId: 'caja',
        descripcion: 'El cliente deja un anticipo y se lleva la mercancía cuando termina de pagar.',
        teSirveSi: 'tus clientes apartan',
        modulos: [m('caja', 'apartados'), m('tpv', 'apartados')],
    },
    {
        id: 'caja.historial',
        nombre: 'Historial de sesiones',
        appId: 'caja',
        descripcion: 'Las sesiones y los cierres de días anteriores, caja por caja.',
        teSirveSi: 'tienes varias cajas o varios turnos al día',
        modulos: [m('caja', 'sesiones'), m('caja', 'cierres'), m('tpv', 'sesiones')],
    },
    // ── Trastienda ──
    {
        id: 'tpv.precios',
        nombre: 'Precios y promociones',
        appId: 'tpv',
        descripcion: 'Listas de precios (mayoreo, por cliente) y promociones con vigencia.',
        teSirveSi: 'no todos tus clientes pagan el mismo precio',
        modulos: [m('tpv', 'listas-precios'), m('tpv', 'promociones'), m('ventas', 'listas-precios'), m('ventas', 'promociones')],
    },
    {
        id: 'tpv.reportes',
        nombre: 'Reportes de la caja',
        appId: 'tpv',
        descripcion: 'Ventas por producto, por cajero y por forma de pago.',
        teSirveSi: 'quieres saber qué se vende más y quién lo vende',
        modulos: [m('tpv', 'reportes')],
    },
    {
        id: 'tpv.exportar',
        nombre: 'Exportar a facturación',
        appId: 'tpv',
        descripcion: 'Los tickets del periodo en un archivo para tu sistema de facturación o tu contador.',
        teSirveSi: 'otro sistema o tu contador hace la factura global',
        modulos: [m('tpv', 'reportes/export-fiscal')],
    },
    // ── Ventas ──
    {
        id: 'ventas.credito',
        nombre: 'Vender a crédito',
        appId: 'ventas',
        descripcion: 'Cuentas por cobrar, pagos recibidos, antigüedad de saldos y condiciones de pago.',
        teSirveSi: 'tus clientes te pagan después',
        modulos: [
            m('ventas', 'cobranza/cxc'),
            m('ventas', 'cobranza/pagos'),
            m('ventas', 'cobranza/antiguedad'),
            m('ventas', 'configuracion/condiciones-pago'),
        ],
    },
    {
        id: 'ventas.cotizaciones',
        nombre: 'Cotizaciones y pedidos',
        appId: 'ventas',
        descripcion: 'Cotiza, convierte en pedido y entrega con remisión antes de facturar. Con sus reportes: lo remitido sin facturar y los pedidos por surtir.',
        teSirveSi: 'vendes por encargo o a empresas',
        modulos: [
            m('ventas', 'cotizaciones'),
            m('ventas', 'pedidos'),
            m('ventas', 'remisiones'),
            // V8 · Los reportes de lo que está en camino van con la función, no con «Reportes de ventas».
            m('ventas', 'reportes/remitido-sin-facturar'),
            m('ventas', 'reportes/pedidos-por-surtir'),
        ],
    },
    {
        id: 'ventas.clasificar',
        nombre: 'Grupos de cliente',
        appId: 'ventas',
        // V-8: «Tipos de cliente» salió del catálogo (persona física o moral ya está en la ficha).
        descripcion: 'Agrupa a tus clientes para darles su lista de precios, su plazo y su tope de crédito.',
        teSirveSi: 'tienes mayoristas, distribuidores o clientes frecuentes',
        modulos: [m('ventas', 'clientes/grupos')],
    },
    {
        id: 'ventas.reportes',
        nombre: 'Reportes de ventas',
        appId: 'ventas',
        descripcion: 'Ventas por periodo, por cliente, por producto y por caja y cajero.',
        teSirveSi: 'quieres comparar meses o ver a quién le vendes más',
        modulos: [
            m('ventas', 'reportes/por-periodo'),
            m('ventas', 'reportes/por-cliente'),
            m('ventas', 'reportes/por-producto'),
            m('ventas', 'reportes/por-caja-cajero'),
        ],
    },
    // ── Inventario ──
    {
        id: 'inventario.bodegas',
        nombre: 'Varias bodegas',
        appId: 'inventario',
        descripcion: 'Bodegas y traspasos entre ellas, con lo que va en camino.',
        teSirveSi: 'guardas mercancía en más de un lugar',
        modulos: [m('inventario', 'bodegas'), m('inventario', 'traspasos')],
    },
    {
        id: 'inventario.minimos',
        nombre: 'Mínimos y alertas',
        appId: 'inventario',
        descripcion: 'Avisa cuando algo está por acabarse.',
        teSirveSi: 'se te acaban cosas sin darte cuenta',
        modulos: [m('inventario', 'alertas'), m('inventario', 'configuracion/niveles-stock'), m('inventario', 'configuracion/alertas')],
    },
    {
        id: 'inventario.lotes',
        nombre: 'Lotes y caducidades',
        appId: 'inventario',
        descripcion: 'El lote y la caducidad de lo que recibes, y qué está por vencer.',
        teSirveSi: 'vendes alimentos, medicinas o algo que caduca',
        modulos: [m('inventario', 'reportes/caducidades')],
    },
    {
        id: 'inventario.etiquetas',
        nombre: 'Etiquetas',
        appId: 'inventario',
        descripcion: 'Plantillas e impresión de etiquetas con precio y código de barras.',
        teSirveSi: 'etiquetas tus productos',
        modulos: [m('inventario', 'etiquetas')],
    },
    {
        id: 'inventario.avanzado',
        nombre: 'Reportes avanzados',
        appId: 'inventario',
        descripcion: 'Rotación y ABC, merma, existencias a una fecha y 5 reportes más; método de costeo y unidades de medida.',
        teSirveSi: 'quieres medir rotación, merma o exactitud, o vendes por kilo o por caja',
        modulos: [
            ...[
                'reportes/existencias',
                'reportes/resumen-movimientos',
                'reportes/sin-movimiento',
                'reportes/merma',
                'reportes/rendimiento',
                'reportes/rotacion-abc',
                'reportes/exactitud-conteos',
                'reportes/contra-libro',
                'configuracion/costeo',
                'unidades',
            ].map((r) => m('inventario', r)),
        ],
    },
    // ── Compras ──
    {
        id: 'compras.reabastecimiento',
        nombre: 'Reabastecimiento',
        appId: 'compras',
        descripcion: 'Sugiere qué pedir con lo que se vende, y las solicitudes de compra.',
        teSirveSi: 'compras seguido a los mismos proveedores',
        modulos: [m('compras', 'reabastecimiento'), m('compras', 'solicitudes')],
    },
    {
        // plan-orden-de-compra-aparte · OC-10: pedirle al proveedor antes de comprar. Apagada en
        // Esencial: la compra de mostrador no pasa por una orden (OC-7).
        id: 'compras.ordenes',
        nombre: 'Pedir a proveedores',
        appId: 'compras',
        descripcion: 'Órdenes de compra: lo que pides, lo que va llegando y lo que falta, aparte de lo que compras.',
        teSirveSi: 'le pides a tus proveedores y te entregan después',
        modulos: [m('compras', 'ordenes-de-compra')],
    },
    {
        id: 'compras.cotizaciones',
        nombre: 'Cotizar con proveedores',
        appId: 'compras',
        descripcion: 'Pide precio a varios proveedores y compara antes de comprar.',
        teSirveSi: 'comparas precios antes de cada compra grande',
        modulos: [m('compras', 'cotizaciones')],
    },
    {
        id: 'compras.recepciones',
        nombre: 'Recepciones parciales',
        appId: 'compras',
        descripcion: 'Recibe una compra en varias entregas y lleva lo que falta.',
        teSirveSi: 'tus proveedores te entregan por partes',
        modulos: [m('compras', 'recepciones')],
    },
    {
        id: 'compras.devoluciones',
        nombre: 'Devoluciones a proveedor',
        appId: 'compras',
        descripcion: 'Regresa mercancía al proveedor y lleva el saldo a tu favor.',
        teSirveSi: 'devuelves mercancía dañada o que no se vendió',
        modulos: [m('compras', 'devoluciones')],
    },
    {
        id: 'compras.recurrentes',
        nombre: 'Gastos recurrentes',
        appId: 'compras',
        descripcion: 'La renta, la luz y lo que pagas cada mes, sin capturarlo cada vez.',
        teSirveSi: 'tienes gastos fijos cada mes',
        modulos: [m('compras', 'pagos/recurrentes')],
    },
    {
        id: 'compras.reportes',
        nombre: 'Reportes de compras',
        appId: 'compras',
        descripcion: 'Compras por periodo, por proveedor y por producto, gastos por concepto y antigüedad de saldos.',
        teSirveSi: 'quieres ver en qué y con quién gastas',
        modulos: [
            m('compras', 'reportes/por-periodo'),
            m('compras', 'reportes/gastos-por-concepto'),
            m('compras', 'reportes/por-proveedor'),
            m('compras', 'reportes/por-producto'),
            m('compras', 'pagos/antiguedad'),
        ],
    },
    // ── Producción ──
    {
        id: 'produccion',
        nombre: 'Producción',
        appId: 'produccion',
        descripcion: 'Recetas, órdenes de producción y lo que cuesta lo que fabricas.',
        teSirveSi: 'fabricas o preparas lo que vendes',
        modulos: [],
        app: 'produccion',
    },
    // ── Bancos ──
    {
        id: 'bancos.programados',
        nombre: 'Pagos programados',
        appId: 'bancos',
        descripcion: 'Lo que tienes por pagar, en calendario, y el flujo de efectivo que proyecta.',
        teSirveSi: 'quieres saber si te alcanza para lo que viene',
        modulos: [m('bancos', 'por-pagar'), m('bancos', 'calendario'), m('bancos', 'flujo')],
    },
    {
        id: 'bancos.conciliacion',
        nombre: 'Conciliación bancaria',
        appId: 'bancos',
        descripcion: 'Empareja tu estado de cuenta con tus movimientos, con reglas y comisiones.',
        teSirveSi: 'tú o tu contador concilian el banco',
        modulos: [m('bancos', 'conciliacion'), m('bancos', 'conciliacion/reglas'), m('bancos', 'reportes/comisiones')],
    },
    // ── Contabilidad ──
    {
        id: 'contabilidad',
        nombre: 'Mi contabilidad',
        appId: 'contabilidad',
        descripcion: 'Pólizas, catálogo de cuentas, impuestos del mes y estados financieros.',
        teSirveSi: 'llevas tu contabilidad tú o tu contador la lleva en Pittaj',
        modulos: [],
        app: 'contabilidad',
    },
    // ── Fiscal ──
    {
        id: 'fiscal.descarga',
        nombre: 'Descarga del SAT',
        appId: 'fiscal',
        descripcion: 'Baja del SAT las facturas que te hicieron, con tu e.firma, y revísalas en el buzón.',
        teSirveSi: 'quieres tener todas tus facturas recibidas sin pedirlas',
        modulos: [m('fiscal', 'descarga'), m('fiscal', 'buzon'), m('fiscal', 'efirma'), m('compras', 'buzon-cfdi')],
    },
    {
        id: 'fiscal.complementos',
        nombre: 'Complementos de pago',
        appId: 'fiscal',
        descripcion: 'El comprobante que pide el SAT cuando te pagan una factura a crédito.',
        teSirveSi: 'facturas en parcialidades o a crédito (PPD)',
        modulos: [m('fiscal', 'complementos')],
    },
    {
        id: 'fiscal.declaracion',
        nombre: 'Preparar la declaración',
        appId: 'fiscal',
        descripcion: 'Qué facturas faltan por declarar y la conciliación con lo que el SAT tiene.',
        teSirveSi: 'preparas tú la declaración mensual',
        modulos: [m('fiscal', 'revision'), m('fiscal', 'conciliacion')],
    },
    {
        id: 'fiscal.importar',
        nombre: 'Importar de otro sistema',
        appId: 'fiscal',
        descripcion: 'Trae las facturas que emitiste con otro sistema.',
        teSirveSi: 'vienes de otro sistema de facturación',
        modulos: [m('fiscal', 'emitidos-externos')],
    },
    // ── Organización ──
    {
        id: 'org.permisos',
        nombre: 'Permisos finos',
        appId: 'org',
        descripcion: 'Ajusta permiso por permiso, más allá de los roles.',
        teSirveSi: 'los roles no alcanzan para lo que quieres limitar',
        modulos: [m('org', 'permisos')],
    },
    {
        id: 'org.departamentos',
        nombre: 'Departamentos',
        appId: 'org',
        descripcion: 'Reparte gastos y personas por área, y ve los gastos de cada una.',
        teSirveSi: 'quieres saber cuánto gasta cada área',
        modulos: [m('org', 'departamentos'), m('compras', 'reportes/gastos-por-departamento')],
    },
    {
        id: 'org.lineas',
        nombre: 'Líneas de negocio',
        appId: 'org',
        descripcion: 'Separa los números de giros distintos dentro de la misma empresa.',
        teSirveSi: 'tienes más de un giro (tienda y taller, por ejemplo)',
        modulos: [m('org', 'lineas-de-negocio')],
    },
    {
        id: 'org.auditoria',
        nombre: 'Auditoría',
        appId: 'org',
        descripcion: 'La Bitácora de quién hizo qué y el registro de accesos.',
        teSirveSi: 'varias personas usan Pittaj y quieres saber quién hizo qué',
        modulos: [m('org', 'auditoria/bitacora'), m('org', 'auditoria/accesos')],
    },
    {
        id: 'org.monedas',
        nombre: 'Varias monedas',
        appId: 'org',
        descripcion: 'Compra o vende en dólares u otra moneda, con su tipo de cambio.',
        teSirveSi: 'compras o vendes en otra moneda',
        modulos: [m('org', 'configuracion/monedas')],
    },
];

export type FuncionId = string;

/** La clave en `tenant_settings`: `{ [funcionId]: boolean }`. Solo lo que el cliente tocó. */
export const CLAVE_DE_LAS_FUNCIONES = 'suite.funciones';

/** Lo que el cliente encendió (`true`) o apagó (`false`). Una función ausente sigue a su perfil. */
export type FuncionesDelTenant = Readonly<Record<FuncionId, boolean>>;

export const IDS_DE_FUNCION: readonly string[] = FUNCIONES_DE_LA_SUITE.map((f) => f.id);

export function funcionDeLaSuite(id: string): FuncionDeLaSuite | undefined {
    return FUNCIONES_DE_LA_SUITE.find((f) => f.id === id);
}

/** La función a la que pertenece un módulo (`<appId>/<ruta>`); undefined si es de Esencial. */
export function funcionDelModulo(clave: string): FuncionDeLaSuite | undefined {
    const app = clave.split('/')[0];
    return FUNCIONES_DE_LA_SUITE.find((f) => f.modulos.includes(clave) || (f.app !== undefined && f.app === app));
}

/** Las funciones de una app, en el orden en que se enseñan. */
export function funcionesDeLaApp(appId: AppId): readonly FuncionDeLaSuite[] {
    return FUNCIONES_DE_LA_SUITE.filter((f) => f.appId === appId);
}

/** Lo que apaga (o enciende) una lista de funciones, en la forma de `Visibilidad`. */
export function visibilidadDeFunciones(ids: readonly string[], valor: boolean): Visibilidad {
    const apps: Record<string, boolean> = {};
    const modulos: Record<string, boolean> = {};
    for (const id of ids) {
        const f = funcionDeLaSuite(id);
        if (!f) continue;
        if (f.app) apps[f.app] = valor;
        for (const k of f.modulos) modulos[k] = valor;
    }
    return { apps, modulos };
}

/**
 * ¿Está encendida esta función en esta visibilidad? Una función de app sigue a su app; una de
 * módulos está encendida si al menos uno de sus módulos se ve (así una lista puesta a mano por el
 * backoffice, que apague solo una parte, no la enseña como apagada).
 */
export function funcionEncendida(v: Visibilidad, id: string): boolean {
    const f = funcionDeLaSuite(id);
    if (!f) return true;
    if (f.app) return v.apps[f.app] !== false;
    if (v.apps[f.appId] === false) return false;
    return f.modulos.some((k) => v.apps[k.split('/')[0]!] !== false && v.modulos[k] !== false);
}

/**
 * B1 · **Bancos sencillo** (D5 del plan de despachos): Bancos sin pagos programados ni
 * conciliación, para quien solo quiere ver por dónde se fue el dinero. Queda Cuentas (con sus
 * traspasos), Movimientos, Efectivo, Saldos, Por categoría y Categorías.
 *
 * - **Flujo de efectivo va con Calendario:** proyecta solo los pagos programados ahí.
 * - **Conciliación arrastra a Reglas y Comisiones:** las reglas emparejan líneas del estado de
 *   cuenta, y las comisiones se leen de lo que la conciliación separó.
 *
 * Desde plan-funciones (F0) son dos funciones, `bancos.programados` y `bancos.conciliacion`; esta
 * lista se deriva de ellas.
 */
export const MODULOS_APAGADOS_EN_BANCOS_SENCILLO: readonly string[] = ['bancos.programados', 'bancos.conciliacion'].flatMap(
    (id) => funcionDeLaSuite(id)!.modulos,
);

/** Las apps que una función de app enciende entera. */
export function appsQueSonFuncion(): readonly AppId[] {
    return FUNCIONES_DE_LA_SUITE.flatMap((f) => (f.app ? [f.app] : []));
}

/** El nombre de una app, para los textos («Funciones de Inventario»). */
export function nombreDeApp(appId: AppId): string {
    return appDeLaSuite(appId)?.nombre ?? appId;
}

/**
 * plan-funciones (F6) · Fuerza una función en una lista de visibilidad (la del soporte, modo
 * personalizado): enciende o apaga su app o sus módulos y deja lo demás como estaba.
 */
export function forzarFuncion(v: Visibilidad, id: string, encendida: boolean): Visibilidad {
    const f = funcionDeLaSuite(id);
    if (!f) return v;
    const apps = { ...v.apps };
    const modulos = { ...v.modulos };
    if (f.app) {
        if (encendida) delete apps[f.app];
        else apps[f.app] = false;
    }
    for (const k of f.modulos) {
        if (encendida) delete modulos[k];
        else modulos[k] = false;
    }
    return { apps, modulos };
}

/** Copia a `destino` lo que `origen` dice de una función (para «el soporte no la toca»). */
export function copiarFuncion(destino: Visibilidad, origen: Visibilidad, id: string): Visibilidad {
    return forzarFuncion(destino, id, funcionEncendida(origen, id));
}
