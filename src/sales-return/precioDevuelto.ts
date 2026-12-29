/**
 * @fileoverview Cuánto se devuelve por pieza de un renglón de ticket.
 *
 * QA 2026-12-29 · La web y el escritorio devolvían `unitPriceAmount`, el precio de lista: un martillo
 * vendido con 10 % de descuento ($170.10) se reembolsaba a $189, y con precios antes de IVA se habría
 * devuelto sin el IVA. Lo que el cliente pagó por pieza es lo que cobró el renglón (ya con su
 * descuento e impuestos) entre su cantidad, con la parte de las promociones del ticket descontada en
 * proporción. Regla única: la web la usa de aquí y el escritorio la espeja en `PrecioDevuelto.cs`.
 */

export interface RenglonParaDevolver {
  readonly quantity: number;
  /** Lo que cobró el renglón: con su descuento y sus impuestos. */
  readonly totalAmount: number;
}

export interface TicketParaDevolver {
  /** Lo que cobró el ticket: la suma de renglones menos sus promociones. */
  readonly totalAmount: number;
  readonly lines: readonly RenglonParaDevolver[];
}

/** Precio por pieza a reembolsar de `renglon`, a centavos. */
export function precioDevuelto(ticket: TicketParaDevolver, renglon: RenglonParaDevolver): number {
  if (!(renglon.quantity > 0)) return 0;
  const sumaDeRenglones = ticket.lines.reduce((suma, l) => suma + l.totalAmount, 0);
  // Sin promociones (o un ticket raro cuya suma no cuadra) el factor es 1.
  const factor =
    sumaDeRenglones > 0 && ticket.totalAmount > 0 && ticket.totalAmount < sumaDeRenglones
      ? ticket.totalAmount / sumaDeRenglones
      : 1;
  return Math.round(((renglon.totalAmount * factor) / renglon.quantity) * 100) / 100;
}
