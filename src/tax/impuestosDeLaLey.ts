/**
 * @fileoverview I0 del plan de impuestos · Los impuestos de la ley: Pittaj los trae todos y el negocio
 * solo los enciende.
 * @module Contracts/Tax
 *
 * Cada negocio tiene **todos** (IM-2) con un id que se calcula igual en la web y en cada computadora
 * (IM-3: {@link idDelImpuestoDeLaLey}), así que el sync no puede duplicarlos. Los de la ley no se
 * editan ni se borran (IM-4): se encienden, se apagan y se elige el predeterminado. Lo raro sigue
 * siendo posible como **especial**, validado con {@link validarImpuestoEspecial} (IM-9).
 *
 * **Las tasas y cuotas salen de la ley vigente**, no del plan ni de las maquetas:
 * - LIVA, arts. 1o. (16 %), 2o.-A (tasa 0 %) y 9o. (exentos).
 * - LIEPS, art. 2o., fr. I, con la reforma del DOF 07-11-2025 y el Acuerdo de cuotas actualizadas
 *   del DOF 22-12-2025. Texto consolidado: diputados.gob.mx/LeyesBiblio (LIEPS, últ. ref. 07-11-2025).
 *
 * Lo que la ley no deja claro o cambia cada año va con `aVerificar`: la pantalla lo dice y el
 * backoffice (I4) lo revisa antes de cada 1o. de enero. Los combustibles (incisos D y H) no están:
 * sus cuotas se ajustan cada semana y no los vende el retail de Pittaj.
 *
 * Espejo C#: `Pittaj.Domain/Tax/ImpuestosDeLaLey.cs`, con los mismos casos de prueba.
 */
import { idDeterminista } from '../shared/idDeterminista.js';
import type { CategoriaDeIeps } from './iepsDeLaLey.js';
import type { TaxKind } from './schemas/createTax.schema.js';

/** Cómo se agrupan en la pantalla. */
export type GrupoDeImpuesto = 'IVA' | 'IEPS';

export interface ImpuestoDeLaLey {
    /** Clave estable: no cambia aunque cambie el nombre o la tasa. */
    readonly clave: string;
    /** Como lo dice un negocio, no como lo dice la ley. */
    readonly nombre: string;
    readonly grupo: GrupoDeImpuesto;
    readonly kind: TaxKind;
    /** c_TipoFactor del CFDI. Null en «No objeto». */
    readonly satFactor: 'Tasa' | 'Cuota' | 'Exento' | null;
    /** c_Impuesto: 002 IVA, 003 IEPS. */
    readonly satCode: '002' | '003' | null;
    /** Tasa como fracción (0.265) o cuota en pesos por {@link unidadDeCuota}. */
    readonly tasaOCuota: number;
    /** Solo en cuotas: por qué unidad se paga. */
    readonly unidadDeCuota?: 'litro' | 'cigarro';
    readonly iepsCategoria?: CategoriaDeIeps;
    /** Para qué sirve, en una línea. */
    readonly paraQue: string;
    /** El fundamento. */
    readonly articulo: string;
    /** IM-5: encendido de fábrica. El IEPS nunca. */
    readonly encendidoDeFabrica: boolean;
    /** IM-6: se elige en el producto. El IVA de la frontera no: lo decide la sucursal. */
    readonly seleccionableEnProducto: boolean;
    /** Desde cuándo rige este valor (AAAA-MM-DD). */
    readonly vigenteDesde: string;
    /** Qué hay que confirmar con la fuente oficial antes de confiar en el valor. */
    readonly aVerificar?: string;
}

const V2026 = '2026-01-01';
const LIEPS = 'LIEPS art. 2o., fr. I';

export const IMPUESTOS_DE_LA_LEY: readonly ImpuestoDeLaLey[] = [
    // ── IVA ──
    { clave: 'iva.16', nombre: 'IVA 16 %', grupo: 'IVA', kind: 'IVA', satFactor: 'Tasa', satCode: '002', tasaOCuota: 0.16,
      paraQue: 'La tasa general: casi todo lo que se vende.', articulo: 'LIVA art. 1o.',
      encendidoDeFabrica: true, seleccionableEnProducto: true, vigenteDesde: '2010-01-01' },
    { clave: 'iva.0', nombre: 'IVA tasa 0 %', grupo: 'IVA', kind: 'ZERO', satFactor: 'Tasa', satCode: '002', tasaOCuota: 0,
      paraQue: 'Alimentos básicos sin procesar, medicinas de patente, agua no gaseosa en envase de 10 L o más.', articulo: 'LIVA art. 2o.-A',
      encendidoDeFabrica: true, seleccionableEnProducto: true, vigenteDesde: '2010-01-01' },
    { clave: 'iva.exento', nombre: 'Exento de IVA', grupo: 'IVA', kind: 'EXEMPT', satFactor: 'Exento', satCode: '002', tasaOCuota: 0,
      paraQue: 'Libros, periódicos y revistas; suelo; casa habitación; lo que la ley exenta.', articulo: 'LIVA art. 9o.',
      encendidoDeFabrica: true, seleccionableEnProducto: true, vigenteDesde: '2010-01-01' },
    { clave: 'no-objeto', nombre: 'No objeto de impuesto', grupo: 'IVA', kind: 'NOT_OBJECT', satFactor: null, satCode: null, tasaOCuota: 0,
      paraQue: 'Lo que no es venta de bienes ni servicios: cuotas, donativos, reembolsos.', articulo: 'CFDI 4.0, ObjetoImp 01',
      encendidoDeFabrica: true, seleccionableEnProducto: true, vigenteDesde: '2022-01-01' },
    { clave: 'iva.8.frontera', nombre: 'IVA 8 % (región fronteriza)', grupo: 'IVA', kind: 'IVA', satFactor: 'Tasa', satCode: '002', tasaOCuota: 0.08,
      paraQue: 'Estímulo de la región fronteriza: se cobra solo en las sucursales de la región, sobre lo que lleva IVA 16 %.',
      articulo: 'Decretos de estímulos fiscales región fronteriza norte (DOF 28-12-2018) y sur (DOF 30-12-2020)',
      encendidoDeFabrica: false, seleccionableEnProducto: false, vigenteDesde: '2019-01-01',
      aVerificar: 'Que el decreto siga prorrogado para el año en curso y que la empresa esté inscrita en el padrón del estímulo.' },

    // ── IEPS · A) Bebidas con contenido alcohólico y cerveza ──
    { clave: 'ieps.a.14', nombre: 'IEPS cerveza y bebidas hasta 14° GL', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 0.265, iepsCategoria: 'A',
      paraQue: 'Cerveza, vinos y bebidas con hasta 14 grados.', articulo: `${LIEPS}, inciso A), num. 1`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },
    { clave: 'ieps.a.20', nombre: 'IEPS bebidas de más de 14° y hasta 20° GL', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 0.3, iepsCategoria: 'A',
      paraQue: 'Vinos generosos, licores suaves.', articulo: `${LIEPS}, inciso A), num. 2`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },
    { clave: 'ieps.a.mas20', nombre: 'IEPS bebidas de más de 20° GL', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 0.53, iepsCategoria: 'A',
      paraQue: 'Tequila, mezcal, ron, whisky, vodka y destilados.', articulo: `${LIEPS}, inciso A), num. 3`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },

    // ── B) Alcohol ──
    { clave: 'ieps.b', nombre: 'IEPS alcohol y alcohol desnaturalizado', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 0.5, iepsCategoria: 'B',
      paraQue: 'Alcohol, alcohol desnaturalizado y mieles incristalizables.', articulo: `${LIEPS}, inciso B)`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },

    // ── C) Tabacos labrados y nicotina ──
    { clave: 'ieps.c.cigarros', nombre: 'IEPS cigarros', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 2, iepsCategoria: 'C',
      paraQue: 'Cigarros. Lleva además la cuota por cigarro.', articulo: `${LIEPS}, inciso C), num. 1 (reforma DOF 07-11-2025)`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },
    { clave: 'ieps.c.cuota-cigarro', nombre: 'IEPS cuota por cigarro', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Cuota', satCode: '003', tasaOCuota: 0.8516, unidadDeCuota: 'cigarro', iepsCategoria: 'C',
      paraQue: 'La cuota adicional por cada cigarro (o su equivalente en peso de tabaco o nicotina).', articulo: `${LIEPS}, inciso C), 2º párrafo, y transitorios del DOF 07-11-2025`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026,
      aVerificar: 'La cuota de 2026 sube por transitorio cada año hasta $1.1584 en 2030; confirmar la del año en curso en el DOF.' },
    { clave: 'ieps.c.puros', nombre: 'IEPS puros y otros tabacos labrados', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 2, iepsCategoria: 'C',
      paraQue: 'Puros y otros tabacos labrados que no son hechos a mano.', articulo: `${LIEPS}, inciso C), num. 2`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },
    { clave: 'ieps.c.mano', nombre: 'IEPS puros hechos a mano', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 0.32, iepsCategoria: 'C',
      paraQue: 'Puros y tabacos labrados hechos enteramente a mano.', articulo: `${LIEPS}, inciso C), num. 3`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },
    { clave: 'ieps.c.nicotina', nombre: 'IEPS otros productos con nicotina', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 1, iepsCategoria: 'C',
      paraQue: 'Productos con nicotina sin tabaco (bolsitas, líquidos).', articulo: `${LIEPS}, inciso C), num. 4 (reforma DOF 07-11-2025)`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },

    // ── F) Bebidas energetizantes ──
    { clave: 'ieps.f', nombre: 'IEPS bebidas energetizantes', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 0.25, iepsCategoria: 'F',
      paraQue: 'Bebidas energetizantes y sus concentrados, polvos y jarabes.', articulo: `${LIEPS}, inciso F)`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },

    // ── G) Bebidas saborizadas ──
    { clave: 'ieps.g.azucar', nombre: 'IEPS bebidas con azúcar', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Cuota', satCode: '003', tasaOCuota: 3.0818, unidadDeCuota: 'litro', iepsCategoria: 'G',
      paraQue: 'Refrescos y bebidas saborizadas con azúcares añadidos, por litro.', articulo: `${LIEPS}, inciso G), 1er párrafo (reforma DOF 07-11-2025)`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026,
      aVerificar: 'La cuota se actualiza cada 1o. de enero (CFF art. 17-A): confirmar la del año en curso en el DOF.' },
    { clave: 'ieps.g.edulcorante', nombre: 'IEPS bebidas con edulcorante', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Cuota', satCode: '003', tasaOCuota: 1.5, unidadDeCuota: 'litro', iepsCategoria: 'G',
      paraQue: 'Refrescos y bebidas saborizadas con edulcorantes, por litro.', articulo: `${LIEPS}, inciso G), 1er párrafo (reforma DOF 07-11-2025)`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026,
      aVerificar: 'La cuota se actualiza cada 1o. de enero (CFF art. 17-A): confirmar la del año en curso en el DOF.' },

    // ── I) Plaguicidas ──
    { clave: 'ieps.i.1y2', nombre: 'IEPS plaguicidas categorías 1 y 2', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 0.09, iepsCategoria: 'I',
      paraQue: 'Plaguicidas de toxicidad aguda categorías 1 y 2.', articulo: `${LIEPS}, inciso I), num. 1`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },
    { clave: 'ieps.i.3', nombre: 'IEPS plaguicidas categoría 3', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 0.07, iepsCategoria: 'I',
      paraQue: 'Plaguicidas de toxicidad aguda categoría 3.', articulo: `${LIEPS}, inciso I), num. 2`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },
    { clave: 'ieps.i.4', nombre: 'IEPS plaguicidas categoría 4', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 0.06, iepsCategoria: 'I',
      paraQue: 'Plaguicidas de toxicidad aguda categoría 4.', articulo: `${LIEPS}, inciso I), num. 3`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },

    // ── J) Alimentos no básicos de alta densidad calórica ──
    { clave: 'ieps.j', nombre: 'IEPS botanas, dulces y alimentos calóricos', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 0.08, iepsCategoria: 'J',
      paraQue: 'Botanas, confitería, chocolate, flanes, dulces, cremas de cacahuate, cereales preparados y helados con 275 kcal o más por 100 g.',
      articulo: `${LIEPS}, inciso J)`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },

    // ── K) Videojuegos ──
    { clave: 'ieps.k', nombre: 'IEPS videojuegos para adultos', grupo: 'IEPS', kind: 'IEPS', satFactor: 'Tasa', satCode: '003', tasaOCuota: 0.08, iepsCategoria: 'K',
      paraQue: 'Videojuegos en formato físico con contenido violento, extremo o para adultos (no aptos para menores de 18).',
      articulo: `${LIEPS}, inciso K) (adicionado DOF 07-11-2025)`,
      encendidoDeFabrica: false, seleccionableEnProducto: true, vigenteDesde: V2026 },
];

/** El de la clave, o undefined. */
export function impuestoDeLaLey(clave: string): ImpuestoDeLaLey | undefined {
    return IMPUESTOS_DE_LA_LEY.find((i) => i.clave === clave);
}

/** Lo mínimo para nombrar y ordenar un impuesto del negocio en una lista para elegir. */
export interface ImpuestoParaElegir {
    readonly name: string;
    readonly clave?: string | null;
}

/**
 * T2 de P-011 · El nombre que se ve al elegir: el de la ley si el impuesto es de la ley («IVA tasa 0 %»,
 * «Exento de IVA»), y el suyo si es especial. El nombre guardado no cambia: las computadoras viejas
 * adoptan por nombre (`NOMBRE_HEREDADO` de la nube). Espejo: `ImpuestosDeLaLey.NombreParaElegir`.
 */
export function nombreParaElegir(t: ImpuestoParaElegir): string {
    return (t.clave ? impuestoDeLaLey(t.clave)?.nombre : undefined) ?? t.name;
}

/** Orden de uso: IVA 16 %, 8 % de frontera, tasa 0, exento, no objeto, y luego los IEPS como en la ley. */
const PRIMEROS: readonly string[] = ['iva.16', 'iva.8.frontera', 'iva.0', 'iva.exento', 'no-objeto'];

/**
 * T2 de P-011 · Ordena por uso, no por abecedario: los de la ley primero (los del IVA en el orden en
 * que más se usan, los demás como vienen en la ley) y los especiales al final, por nombre.
 * Espejo: `ImpuestosDeLaLey.OrdenarParaElegir`.
 */
export function ordenarParaElegir<T extends ImpuestoParaElegir>(impuestos: readonly T[]): T[] {
    const lugar = (t: T): number => {
        if (!t.clave) return Number.MAX_SAFE_INTEGER;
        const p = PRIMEROS.indexOf(t.clave);
        if (p >= 0) return p;
        const l = IMPUESTOS_DE_LA_LEY.findIndex((i) => i.clave === t.clave);
        return l >= 0 ? PRIMEROS.length + l : Number.MAX_SAFE_INTEGER;
    };
    return [...impuestos].sort((a, b) => lugar(a) - lugar(b) || nombreParaElegir(a).localeCompare(nombreParaElegir(b), 'es'));
}

/**
 * IM-3 · El id de un impuesto de la ley en un negocio. La web y cada computadora lo calculan igual,
 * así que «IVA 16 %» no puede llegar dos veces al sync. Espejo: `ImpuestosDeLaLey.IdEn`.
 */
export function idDelImpuestoDeLaLey(tenantId: string, clave: string): string {
    return idDeterminista(`impuesto-de-la-ley:${tenantId.trim().toLowerCase()}:${clave}`);
}

// ─────────────────────────── especiales y emparejamiento ───────────────────────────

/** Lo que importa de un impuesto para compararlo con la ley. */
export interface ImpuestoComparable {
    readonly kind: string;
    readonly satFactor: string | null | undefined;
    /** Tasa como fracción o cuota en pesos. */
    readonly rate: number;
    readonly iepsCategoria?: string | null;
}

const factorDe = (f: string | null | undefined): string => (f ?? '').trim().toLowerCase();
const igual = (a: number, b: number) => Math.abs(a - b) < 0.000_001;

/**
 * IM-10 · El impuesto de la ley igual a uno que el negocio ya tiene: mismo tipo, factor y tasa o
 * cuota, y misma clase de IEPS. Si el que existe no tiene clase y dos de la ley comparten tasa (el 8 %
 * de los incisos J y K), no se adivina: null, y queda como especial.
 */
export function emparejarConLaLey(impuesto: ImpuestoComparable): ImpuestoDeLaLey | null {
    const candidatos = IMPUESTOS_DE_LA_LEY.filter(
        (l) => l.kind === impuesto.kind && factorDe(l.satFactor) === factorDe(impuesto.satFactor) && igual(l.tasaOCuota, impuesto.rate),
    );
    const clase = (impuesto.iepsCategoria ?? '').trim().toUpperCase();
    const conClase = clase ? candidatos.filter((c) => c.iepsCategoria === clase) : candidatos;
    return conClase.length === 1 ? conClase[0]! : null;
}

/**
 * IM-9 · Un impuesto especial (que no es de la ley) se valida contra lo que el SAT acepta:
 * - IVA por tasa: 16 %, 8 % o 0 % (c_TasaOCuota no tiene otros).
 * - IEPS por tasa: una de las tasas de la ley (las fijas de c_TasaOCuota).
 * - IEPS por cuota: mayor a 0 (c_TasaOCuota la da como rango).
 * - Locales: no son de c_TasaOCuota (van en el complemento `implocal`): mayor a 0 y hasta 100 %.
 * El PAC tiene la última palabra; esto evita la mayoría de los rechazos antes de timbrar.
 */
export function validarImpuestoEspecial(impuesto: ImpuestoComparable): { readonly valido: boolean; readonly motivo?: string } {
    const f = factorDe(impuesto.satFactor);
    if (impuesto.kind === 'IVA') {
        if (f !== 'tasa') return { valido: false, motivo: 'El IVA va por tasa.' };
        return [0.16, 0.08, 0].some((t) => igual(t, impuesto.rate))
            ? { valido: true }
            : { valido: false, motivo: 'El SAT solo acepta IVA de 16 %, 8 % o 0 %.' };
    }
    if (impuesto.kind === 'IEPS') {
        if (f === 'cuota') return impuesto.rate > 0 ? { valido: true } : { valido: false, motivo: 'La cuota va en pesos y mayor a 0.' };
        if (f !== 'tasa') return { valido: false, motivo: 'El IEPS va por tasa o por cuota.' };
        const tasas = IMPUESTOS_DE_LA_LEY.filter((l) => l.kind === 'IEPS' && l.satFactor === 'Tasa').map((l) => l.tasaOCuota);
        return tasas.some((t) => igual(t, impuesto.rate))
            ? { valido: true }
            : { valido: false, motivo: `Esa tasa de IEPS no la acepta el SAT. Las de la ley: ${[...new Set(tasas)].map((t) => `${+(t * 100).toFixed(2)} %`).join(', ')}.` };
    }
    if (impuesto.kind === 'LOCAL') {
        return impuesto.rate > 0 && impuesto.rate <= 1 ? { valido: true } : { valido: false, motivo: 'Un impuesto local va entre 0 y 100 %.' };
    }
    return { valido: true };
}

/** I4 · Una fila del backoffice › Impuestos de la ley (`GET /api/admin/impuestos-de-la-ley`). */
export interface UsoDeImpuestoDeLaLey {
    readonly clave: string;
    /** Negocios que ya lo tienen (sembrado o emparejado). */
    readonly negocios: number;
    /** De esos, los que lo tienen encendido. */
    readonly encendidos: number;
    /** Negocios con una vigencia anterior a la del catálogo (el job de la ley aún no les llega). */
    readonly desactualizados: number;
}

export interface ResumenDeImpuestosDeLaLey {
    /** Negocios en total. */
    readonly negocios: number;
    /** Negocios que ya pasaron por la migración (tienen alguna clave). */
    readonly migrados: number;
    readonly impuestos: readonly UsoDeImpuestoDeLaLey[];
}
