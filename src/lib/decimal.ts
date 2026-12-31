import Decimal from "break_infinity.js";

export { Decimal };

export type DecimalSource = Decimal | number | string;

export function d(value: DecimalSource): Decimal {
  return new Decimal(value);
}

export const ZERO: Decimal = d(0);

export const ONE: Decimal = d(1);
