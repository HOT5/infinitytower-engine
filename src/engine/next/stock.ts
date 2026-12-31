import { d } from "../../lib/decimal";
import catalog from "../../content/steam.json";

export type Inventory = Readonly<Record<string, string>>;

export function quantity(value: string) {
  if (typeof value !== "string" || !/^\d+(\.\d+)?(e[+-]?\d+)?$/i.test(value)) throw Error("invalid amount");
  const amount = d(value);
  if (!Number.isFinite(amount.exponent) || amount.toString() !== value) throw Error("invalid precision");
  return amount;
}

export function inventory(saved: Inventory = {}): Inventory {
  for (const [id, value] of Object.entries(saved)) {
    if (Object.hasOwn(Object.prototype, id) || id === "prototype") throw Error("unsafe key");
    quantity(value);
  }
  return { ...Object.fromEntries(catalog.resources.map(id => [id, "0"])), ...saved };
}

export function credit(stock: Inventory, id: string, value: string): Inventory {
  const previous = quantity(stock[id]);
  const gain = quantity(value);
  const next = previous.add(gain);
  if (!gain.gt(0) || !next.sub(previous).eq(gain)) throw Error("invalid credit");
  return { ...stock, [id]: next.toString() };
}

export function debit(stock: Inventory, id: string, value: string): Inventory {
  const previous = quantity(stock[id]);
  const cost = quantity(value);
  const next = previous.sub(cost);
  if (!cost.gt(0) || next.lt(0) || !next.add(cost).eq(previous) || next.eq(previous)) {
    throw Error("insufficient or imprecise stock");
  }
  return { ...stock, [id]: next.toString() };
}
