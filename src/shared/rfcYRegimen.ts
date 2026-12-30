/**
 * @fileoverview T3 de P-011 · El RFC y el régimen fiscal de un tercero (cliente o proveedor).
 *
 * Dos huecos de la prueba masiva del 2026-12-29:
 *   - Un RFC «ABC123» no daba error de forma: solo decía que faltaban C.P. y régimen. Quien lo
 *     completaba lo guardaba, y el timbrado fallaba días después con un error del PAC.
 *   - El régimen no se filtraba por tipo de persona: a una empresa le ofrecía 605 «Sueldos y
 *     salarios». El SAT lo rechaza al timbrar (CFDI40158).
 *
 * El RFC dice qué persona es: 12 caracteres una moral (empresa), 13 una física. Con eso basta
 * para saber qué regímenes le aplican, sin preguntar el tipo aparte. Lo usan la nube (al guardar),
 * la web y el escritorio (al capturar) — el escritorio con su espejo `RfcYRegimen.cs`.
 */

import { z } from 'zod';

/** La forma del SAT: 3 letras (moral) o 4 (física), fecha AAMMDD y homoclave de 3. */
export const FORMA_DEL_RFC = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;

export const MENSAJE_RFC_MAL_FORMADO =
    'El RFC no tiene la forma del SAT: 12 caracteres una empresa, 13 una persona (p. ej. ABC010203XY9).';

export type TipoDePersona = 'FISICA' | 'MORAL';

/** Mayúsculas y sin espacios ni guiones: así lo escribe el SAT. */
export function normalizarRfc(rfc: string | null | undefined): string {
    return (rfc ?? '').toUpperCase().replace(/[\s-]/g, '');
}

export function esRfcBienFormado(rfc: string | null | undefined): boolean {
    return FORMA_DEL_RFC.test(normalizarRfc(rfc));
}

/** La persona que dice el RFC, o `null` si el RFC no tiene la forma del SAT. */
export function tipoDePersonaDelRfc(rfc: string | null | undefined): TipoDePersona | null {
    const r = normalizarRfc(rfc);
    if (!FORMA_DEL_RFC.test(r)) return null;
    return r.length === 12 ? 'MORAL' : 'FISICA';
}

export interface RegimenDelSat {
    readonly clave: string;
    readonly nombre: string;
    readonly fisica: boolean;
    readonly moral: boolean;
}

/** `c_RegimenFiscal` del SAT, con las columnas «Física» y «Moral» del catálogo oficial. */
export const REGIMENES_DEL_SAT: readonly RegimenDelSat[] = [
    { clave: '601', nombre: 'General de Ley Personas Morales', fisica: false, moral: true },
    { clave: '603', nombre: 'Personas Morales con Fines no Lucrativos', fisica: false, moral: true },
    { clave: '605', nombre: 'Sueldos y Salarios e Ingresos Asimilados a Salarios', fisica: true, moral: false },
    { clave: '606', nombre: 'Arrendamiento', fisica: true, moral: false },
    { clave: '607', nombre: 'Régimen de Enajenación o Adquisición de Bienes', fisica: true, moral: false },
    { clave: '608', nombre: 'Demás ingresos', fisica: true, moral: false },
    { clave: '610', nombre: 'Residentes en el Extranjero sin Establecimiento Permanente en México', fisica: true, moral: true },
    { clave: '611', nombre: 'Ingresos por Dividendos (socios y accionistas)', fisica: true, moral: false },
    { clave: '612', nombre: 'Personas Físicas con Actividades Empresariales y Profesionales', fisica: true, moral: false },
    { clave: '614', nombre: 'Ingresos por intereses', fisica: true, moral: false },
    { clave: '615', nombre: 'Régimen de los ingresos por obtención de premios', fisica: true, moral: false },
    { clave: '616', nombre: 'Sin obligaciones fiscales', fisica: true, moral: false },
    { clave: '620', nombre: 'Sociedades Cooperativas de Producción que optan por diferir sus ingresos', fisica: false, moral: true },
    { clave: '621', nombre: 'Incorporación Fiscal', fisica: true, moral: false },
    { clave: '622', nombre: 'Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras', fisica: false, moral: true },
    { clave: '623', nombre: 'Opcional para Grupos de Sociedades', fisica: false, moral: true },
    { clave: '624', nombre: 'Coordinados', fisica: false, moral: true },
    { clave: '625', nombre: 'Actividades Empresariales con ingresos a través de Plataformas Tecnológicas', fisica: true, moral: false },
    { clave: '626', nombre: 'Régimen Simplificado de Confianza', fisica: true, moral: true },
];

/**
 * Los regímenes que le aplican a quien tiene ese RFC. Sin un RFC bien formado, todos: todavía no
 * se sabe qué persona es, y esconder opciones ahí solo confunde.
 */
export function regimenesParaElRfc(rfc: string | null | undefined): readonly RegimenDelSat[] {
    const tipo = tipoDePersonaDelRfc(rfc);
    if (!tipo) return REGIMENES_DEL_SAT;
    return REGIMENES_DEL_SAT.filter((r) => (tipo === 'MORAL' ? r.moral : r.fisica));
}

/**
 * ¿Puede ser el identificador de otro país (NIT, CUIT…)? La nube lo admite a propósito en 8–20
 * caracteres (`CustomerTaxId`): solo 12 y 13 son las longitudes del RFC, y un valor de esa medida
 * sin su forma es un RFC mal escrito, no un NIT.
 */
function pareceIdExtranjero(r: string): boolean {
    return r.length >= 8 && r.length <= 20 && r.length !== 12 && r.length !== 13;
}

/** Lo que admite el campo: vacío, un RFC con su forma, o un identificador de otro país. */
export function esTaxIdAdmisible(rfc: string | null | undefined): boolean {
    const r = normalizarRfc(rfc);
    return r.length === 0 || FORMA_DEL_RFC.test(r) || pareceIdExtranjero(r);
}

/**
 * Qué está mal en la pareja RFC + régimen, dicho para quien captura; `null` si no hay nada.
 * Un régimen desconocido para el catálogo se deja pasar: el SAT añade claves y no queremos
 * bloquear a nadie por una que aún no conocemos.
 */
export function problemaDelRfcYRegimen(
    rfc: string | null | undefined,
    regimen: string | null | undefined,
): string | null {
    const r = normalizarRfc(rfc);
    if (r.length === 0) return null;
    const tipo = tipoDePersonaDelRfc(r);
    const clave = (regimen ?? '').trim();
    if (!tipo) {
        // Un NIT sin régimen del SAT es un cliente de fuera: pasa. Con régimen, tiene que ser RFC.
        return pareceIdExtranjero(r) && !clave ? null : MENSAJE_RFC_MAL_FORMADO;
    }
    if (!clave) return null;
    const entrada = REGIMENES_DEL_SAT.find((x) => x.clave === clave);
    if (!entrada) return null;
    if (tipo === 'MORAL' && !entrada.moral) {
        return `El régimen ${clave} (${entrada.nombre}) es de personas físicas, y este RFC es de una empresa.`;
    }
    if (tipo === 'FISICA' && !entrada.fisica) {
        return `El régimen ${clave} (${entrada.nombre}) es de empresas, y este RFC es de una persona física.`;
    }
    return null;
}

/**
 * RFC opcional para los esquemas de escritura: vacío, con la forma del SAT, o un identificador de
 * otro país (como la nube, que es la que manda al guardar). Sin
 * `transform` a propósito: el tipo de entrada y el de salida siguen siendo `string`, como antes.
 */
export const rfcOpcionalSchema = z
    .string()
    .max(20)
    .refine((v) => esTaxIdAdmisible(v), MENSAJE_RFC_MAL_FORMADO)
    .nullable()
    .optional();
