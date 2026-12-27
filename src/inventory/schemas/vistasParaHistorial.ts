/**
 * La forma en que la plantilla de etiquetas y el plan de conteo entran al historial (tanda C de
 * `ingenieria/tipos-de-pantalla.md`, 2026-12-16).
 *
 * El historial compara campo por campo y guarda cada valor como texto. Una lista (qué lleva la
 * etiqueta, qué días se cuenta) o un código (`CODE128`, `ABC`) se leería mal en el carril, así que
 * aquí se ponen **en palabras** antes de comparar. La nube y el escritorio leen el mismo historial,
 * y por eso la traducción vive aquí y no en cada pantalla.
 */
import type { BarcodeSymbology, LabelField, LabelOutput } from './labelPrint.schema.js';
import { BARCODE_SYMBOLOGY_LABELS, LABEL_FIELD_LABELS, LABEL_OUTPUT_LABELS } from './reglasDeEtiquetas.js';
import type { CountPlanStrategy } from './countPlan.schema.js';

/** Cómo se llama cada estrategia del plan de conteo. */
export const COUNT_PLAN_STRATEGY_LABELS: Readonly<Record<CountPlanStrategy, string>> = {
    ABC: 'Por clase ABC',
    CATEGORY_ROTATION: 'Por categoría, rotando',
    RANDOM: 'Al azar',
};

/** Domingo = 0, como `weekdays` del plan. */
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;

/** Los días de un plan en palabras, de lunes a domingo: «Lun · Mié · Vie». */
export function diasDelPlan(weekdays: ReadonlyArray<number>): string {
    return [...new Set(weekdays)]
        .filter((d) => d >= 0 && d <= 6)
        .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
        .map((d) => DIAS[d])
        .join(' · ');
}

/** La plantilla con su lista de campos, su código y su salida en palabras. */
export function vistaDePlantillaParaHistorial<T extends { readonly fields: ReadonlyArray<string>; readonly symbology: string; readonly output: string }>(
    t: T,
): T & { readonly queLleva: string; readonly simbologia: string; readonly salida: string } {
    return {
        ...t,
        queLleva: t.fields.map((f) => LABEL_FIELD_LABELS[f as LabelField] ?? f).join(' · '),
        simbologia: BARCODE_SYMBOLOGY_LABELS[t.symbology as BarcodeSymbology] ?? t.symbology,
        salida: LABEL_OUTPUT_LABELS[t.output as LabelOutput] ?? t.output,
    };
}

/**
 * El plan con su estrategia, sus días y sus categorías en palabras. Las categorías van por nombre
 * si se dan (`nombres`); sin nombres, por cuántas son. Sin categorías, «Todas».
 */
export function vistaDePlanParaHistorial<T extends { readonly strategy: string; readonly weekdays: ReadonlyArray<number>; readonly categoryIds: ReadonlyArray<string> }>(
    p: T,
    nombres?: ReadonlyMap<string, string>,
): T & { readonly estrategia: string; readonly dias: string; readonly categorias: string } {
    const categorias = p.categoryIds.length === 0
        ? 'Todas'
        : nombres
            ? p.categoryIds.map((id) => nombres.get(id) ?? id).sort((a, b) => a.localeCompare(b, 'es')).join(' · ')
            : `${p.categoryIds.length} ${p.categoryIds.length === 1 ? 'categoría' : 'categorías'}`;
    return {
        ...p,
        estrategia: COUNT_PLAN_STRATEGY_LABELS[p.strategy as CountPlanStrategy] ?? p.strategy,
        dias: diasDelPlan(p.weekdays),
        categorias,
    };
}
