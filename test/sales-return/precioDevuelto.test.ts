import { describe, expect, it } from 'vitest';
import { precioDevuelto } from '../../src/sales-return/precioDevuelto';

describe('precioDevuelto', () => {
  it('devuelve lo que pagó el cliente, con el descuento del renglón (QA TKT-WMATRI-00006)', () => {
    const martillo = { quantity: 2, totalAmount: 340.2 }; // 2 × $189 con 10 %
    const ticket = { totalAmount: 408.6, lines: [martillo, { quantity: 3, totalAmount: 59.4 }, { quantity: 4, totalAmount: 9 }] };
    expect(precioDevuelto(ticket, martillo)).toBe(170.1);
  });

  it('con precio antes de IVA devuelve el IVA también (el total del renglón lo trae)', () => {
    const r = { quantity: 1, totalAmount: 116 };
    expect(precioDevuelto({ totalAmount: 116, lines: [r] }, r)).toBe(116);
  });

  it('reparte las promociones del ticket en proporción', () => {
    const a = { quantity: 1, totalAmount: 300 };
    const b = { quantity: 2, totalAmount: 100 };
    const ticket = { totalAmount: 360, lines: [a, b] }; // $40 de promoción
    expect(precioDevuelto(ticket, a)).toBe(270);
    expect(precioDevuelto(ticket, b)).toBe(45);
  });

  it('cantidad cero no devuelve nada', () => {
    const r = { quantity: 0, totalAmount: 10 };
    expect(precioDevuelto({ totalAmount: 10, lines: [r] }, r)).toBe(0);
  });
});
