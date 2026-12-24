/**
 * @fileoverview E4 · Response del pago de un préstamo (capital + intereses + IVA de los intereses).
 * @module LoanPaymentResponse
 */

import type { BankTransactionResponse } from './BankTransactionResponse.js';

export interface LoanPaymentResponse {
  /** Id del pago: es el del traspaso que lleva el capital a la cuenta `LOAN`. */
  readonly id: string;
  readonly loanAccountId: string;
  readonly fromAccountId: string;
  /** Fecha ISO (YYYY-MM-DD). */
  readonly date: string;
  readonly principalAmount: number;
  readonly interestAmount: number;
  readonly interestTaxAmount: number;
  /** Lo que salió de la cuenta que paga: capital + intereses + IVA. Derivado, no se guarda. */
  readonly totalAmount: number;
  readonly reference: string | null;
  /**
   * Las patas: salida y entrada del capital (si hay), salida de intereses y salida del IVA (las de
   * importe cero no existen).
   */
  readonly transactions: readonly BankTransactionResponse[];
}

/**
 * Parte el descuento del banco cuando solo se conocen el total y el capital: lo demás son intereses
 * con su IVA, y el IVA absorbe el redondeo para que las tres cifras cierren al centavo. Es la misma
 * cuenta en la web y en el escritorio (`PagoDePrestamo.Desglosar`).
 */
export function desgloseDelPagoDePrestamo(
  totalAmount: number,
  principalAmount: number,
  taxRate = 0.16,
): { principalAmount: number; interestAmount: number; interestTaxAmount: number; totalAmount: number } {
  const c = (v: number) => Math.round(v * 100);
  const total = c(totalAmount);
  const capital = Math.min(Math.max(c(principalAmount), 0), total);
  const resto = total - capital;
  const intereses = Math.round(resto / (1 + taxRate));
  return {
    principalAmount: capital / 100,
    interestAmount: intereses / 100,
    interestTaxAmount: (resto - intereses) / 100,
    totalAmount: total / 100,
  };
}
