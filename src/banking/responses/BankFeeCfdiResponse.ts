/**
 * @fileoverview E5 · La factura de comisiones de la pasarela contra sus movimientos de comisión.
 * @module BankFeeCfdiResponse
 *
 * Mercado Pago o Clip se quedan la comisión en cada liquidación, y al mes emiten UNA factura por
 * todas. En Bancos esas comisiones ya existen (`COMISION_BANCARIA` + `IVA_ACREDITABLE`, de la
 * liquidación o del desglose del TPV), así que la factura no es un gasto nuevo: es el comprobante
 * de los que ya están. Esto es lo que se compara antes de ligarla.
 */

/** Los códigos de categoría de una comisión y de su IVA, los mismos que usa la liquidación. */
export const CATEGORIA_DE_COMISION = 'COMISION_BANCARIA';
export const CATEGORIA_DE_IVA_DE_COMISION = 'IVA_ACREDITABLE';

/** Un movimiento que puede estar amparado por la factura. */
export interface BankFeeCandidate {
  readonly id: string;
  readonly accountId: string;
  readonly accountName: string;
  /** Fecha ISO (YYYY-MM-DD). */
  readonly date: string;
  /** `FEE`: la comisión; `TAX`: su IVA. */
  readonly part: 'FEE' | 'TAX';
  readonly amount: number;
  readonly reference: string | null;
  readonly notes: string | null;
  /** Ya lleva el UUID de ESTA factura (se ligó antes). */
  readonly linked: boolean;
  /** Se propone marcarlo: está en la ventana y no lleva el UUID de otra factura. */
  readonly suggested: boolean;
}

/** GET /api/bank-transactions/fee-cfdis/:receivedCfdiId */
export interface BankFeeCfdiCandidatesResponse {
  readonly receivedCfdiId: string;
  readonly uuid: string;
  readonly issuerName: string | null;
  readonly issuerRfc: string;
  /** Fecha ISO de emisión. */
  readonly issuedAt: string | null;
  readonly subtotal: number;
  readonly tax: number;
  readonly total: number;
  /** La ventana en la que se buscaron comisiones (ISO). */
  readonly from: string;
  readonly to: string;
  readonly candidates: readonly BankFeeCandidate[];
}

/** POST /api/bank-transactions/fee-cfdis/:receivedCfdiId */
export interface BankFeeCfdiLinkResponse {
  readonly receivedCfdiId: string;
  readonly uuid: string;
  readonly linkedTransactionIds: readonly string[];
  /** Los movimientos que se registraron por la diferencia (vacío con `difference: 'NONE'`). */
  readonly differenceTransactionIds: readonly string[];
  readonly fee: number;
  readonly tax: number;
}

/**
 * La ventana donde se buscan las comisiones de una factura: del primer día del mes anterior al de
 * emisión hasta el último día del mes de emisión. La pasarela factura el mes que cerró, a veces el
 * último día de ese mes y a veces en los primeros del siguiente; esta ventana cubre las dos.
 */
export function ventanaDeComisiones(issuedAt: string): { from: string; to: string } {
  const [y, m] = issuedAt.slice(0, 10).split('-').map(Number) as [number, number];
  const pad = (n: number) => String(n).padStart(2, '0');
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${prevY}-${pad(prevM)}-01`, to: `${y}-${pad(m)}-${pad(ultimo)}` };
}

/** Lo que dice la factura contra lo que suman los movimientos marcados. */
export interface CuadreDeComisiones {
  readonly fee: number;
  readonly tax: number;
  /** Factura − movimientos. Positivo: la factura dice más (falta registrar). */
  readonly feeDifference: number;
  readonly taxDifference: number;
  /** Cuadra al centavo (comisión e IVA). */
  readonly balanced: boolean;
}

/**
 * Compara el subtotal y el IVA de la factura con la suma de las comisiones y de sus IVA marcados.
 * Es la misma cuenta en la web y en el escritorio (`ComisionesDelCfdi.Cuadrar`).
 */
export function cuadreDeComisiones(
  cfdi: { subtotal: number; tax: number },
  marcados: readonly { part: 'FEE' | 'TAX'; amount: number }[],
): CuadreDeComisiones {
  const c = (v: number) => Math.round(v * 100);
  const fee = marcados.filter((x) => x.part === 'FEE').reduce((s, x) => s + c(x.amount), 0);
  const tax = marcados.filter((x) => x.part === 'TAX').reduce((s, x) => s + c(x.amount), 0);
  const feeDifference = c(cfdi.subtotal) - fee;
  const taxDifference = c(cfdi.tax) - tax;
  return {
    fee: fee / 100,
    tax: tax / 100,
    feeDifference: feeDifference / 100,
    taxDifference: taxDifference / 100,
    balanced: feeDifference === 0 && taxDifference === 0,
  };
}
