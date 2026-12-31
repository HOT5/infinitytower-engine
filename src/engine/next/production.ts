import type { Profile } from "./profile";
import type { compilePress } from "./press";
import { credit, debit, inventory, type Inventory } from "./stock";

export interface Order {
  requestId: string;
  revision: number;
  nodes: ReturnType<typeof compilePress>;
  active: number;
  ticksLeft: number;
  escrow: Inventory;
  completed: number;
}

declare module "./profile" {
  interface Slices { order?: Order }
}

export function start(state: Profile, order: Order): Profile {
  const node = order.nodes[order.active];
  const stock = debit(state.inventory, node.input, node.amount);
  return { ...state, inventory: stock, order: { ...order, ticksLeft: node.ticks,
    escrow: { [node.input]: node.amount } } };
}

export function advance(state: Profile, nowMs: number): Profile {
  let ticks = (nowMs - state.cursorMs) / 1000;
  if (!Number.isInteger(ticks)) throw Error("fixture requires whole ticks");
  while (ticks && state.order && !state.order.completed) {
    const { order } = state;
    if (ticks < order.ticksLeft) {
      state = { ...state, order: { ...order, ticksLeft: order.ticksLeft - ticks } };
      break;
    }
    ticks -= order.ticksLeft;
    const node = order.nodes[order.active];
    if (order.escrow[node.input] !== node.amount || node.remaining !== 1) throw Error("invalid escrow");
    const nodes = order.nodes.map(n => n === node ? { ...n, remaining: 0 } : n);
    const stock = credit(state.inventory, node.output, "1");
    const active = order.active + 1;
    const next = { ...order, nodes, active, escrow: {}, ticksLeft: 0 };
    state = { ...state, inventory: stock };
    state = active === nodes.length
      ? { ...state, order: { ...next, completed: 1 } }
      : start(state, next);
  }
  return { ...state, cursorMs: nowMs };
}

export function prepare(state: Profile, order: Order) {
  const outputs = Object.fromEntries(order.nodes.map(node => [node.output, "0"]));
  return start({ ...state, inventory: inventory({ ...outputs, ...state.inventory }) }, order);
}
