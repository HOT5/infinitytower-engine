import { z } from "zod";
import type { Catalog } from "./catalog";
import { block, byId, decode, id, localId, nat, positive, type Blocker } from "./feature-contract";
import { layout } from "./pack-schema";
import { builtins } from "./legacy-builtins";
import type { Profile } from "./profile";
import type { Command, Module } from "./registry";
import { debit } from "./stock";
import { advanceWorkshop, admit } from "./workshop-run";
import { quote } from "./workshop-plan";
import { draftWorkshop, MAX_ACTIVE, MAX_NODES, MAX_ORDERS, onHand, openOrder, workshop, type Workshop, type WorkshopProfile } from "./workshop-model";
import { validateWorkshop } from "./workshop-recovery";

const configure = z.strictObject({ power: nat.max(10_000), pressure: nat.max(10) });
const socket = z.strictObject({ unit: localId, machine: localId.nullable() });
const accept = z.strictObject({ recipe: id, batches: positive.max(MAX_NODES), revision: nat, clock: z.int().min(0),
  requestId: localId });
const cancel = z.strictObject({ requestId: localId });
const clear = z.strictObject({ item: id, units: positive });
const schema = { configure, socket, accept, cancel, clear };

declare module "./registry" {
  interface Commands {
    configure: z.infer<typeof configure>;
    socket: z.infer<typeof socket>;
    accept: z.infer<typeof accept>;
    cancel: z.infer<typeof cancel>;
    clear: z.infer<typeof clear>;
  }
}

export function createWorkshop(initial: Profile, catalog: Catalog, rawLayout: unknown): WorkshopProfile {
  const initialLayout = decode(layout, rawLayout, "outpost", "layout", "state");
  const machines = Object.fromEntries([...initialLayout.machines].sort(byId).map(machine => [machine.id, machine]));
  const units = Object.fromEntries([...initialLayout.units].sort(byId).map(unit => [unit.id, unit]));
  if (Object.keys(machines).length !== initialLayout.machines.length || Object.keys(units).length !== initialLayout.units.length ||
    Object.values(machines).some(machine => !catalog.machines.has(machine.definition)) ||
    Object.values(units).some(unit => !catalog.goods.get(unit.item)?.reusable)) throw Error("Invalid workshop layout.");
  const fresh = { ...initial, workshop: { revision: 0, nextOrder: 1, nextTicket: 1, powerCursor: 0,
    power: 6, pressure: 0, machines, units, orders: [], leases: {} } };
  validateWorkshop(fresh, catalog, fresh.workshop);
  return fresh;
}

export class Refused extends Error {
  constructor(readonly blocker: Blocker) {
    super(blocker.detail);
  }
}

function refuse(code: string, detail: string): never {
  throw new Refused(block(code, detail));
}

function switchSocket(state: Workshop, catalog: Catalog, { unit: id, machine }: z.infer<typeof socket>) {
  const original = state.units[id];
  if (!original) refuse("missing-tool", "That reusable unit is unavailable.");
  if (original.machine === (machine ?? undefined)) return;
  if (state.leases[id]) refuse("waiting-for-circuit", "The circuit must stay installed while a batch holds it.");
  const unit = { ...original, revision: original.revision + 1 };
  if (machine === null) {
    delete unit.machine;
    delete unit.socket;
  } else {
    const placed = state.machines[machine];
    const definition = placed && catalog.machines.get(placed.definition);
    if (!definition) refuse("machine-unavailable", "Choose a placed station.");
    const occupied = new Set(Object.values(state.units).filter(other => other.machine === machine).map(other => other.socket));
    let socket = 0;
    while (occupied.has(socket)) socket++;
    if (socket >= definition.sockets) refuse("socket-full", "There is no free socket at this station.");
    unit.machine = machine;
    unit.socket = socket;
  }
  state.units[id] = unit;
}

function acceptOrder(state: WorkshopProfile, catalog: Catalog, request: z.infer<typeof accept>) {
  const { workshop } = state;
  const previous = workshop.orders.find(order => order.id === request.requestId);
  if (previous) {
    if (previous.recipe === request.recipe && previous.requested === request.batches) return false;
    refuse("duplicate-request", "That order ID already belongs to a different request.");
  }
  if (request.clock !== state.cursorMs || request.revision !== workshop.revision) {
    refuse("stale-quote", "Stock or workshop state changed. Quote the order again.");
  }
  if (workshop.orders.length >= MAX_ORDERS || workshop.orders.filter(openOrder).length >= MAX_ACTIVE) {
    refuse("queue-full", `This shift holds up to ${MAX_ORDERS} order records and ${MAX_ACTIVE} open orders.`);
  }
  const offer = quote(state, catalog, request.recipe, request.batches);
  if (!offer.nodes.length && offer.blocker) throw new Refused(offer.blocker);
  workshop.orders.push({ id: request.requestId, sequence: workshop.nextOrder++, ticket: workshop.nextTicket++, recipe: request.recipe,
    requested: request.batches, reserves: offer.reserves, nodes: [...offer.nodes], next: 0, phase: "queued" });
  return true;
}

function mutate(previous: Profile, catalog: Catalog, command: Command): Profile {
  const state = draftWorkshop(workshop(previous));
  const draft = state.workshop;
  const { kind, nowMs, ...body } = command;
  if (!Number.isSafeInteger(nowMs)) throw Error("Invalid workshop clock.");
  switch (kind) {
    case "configure": {
      const { power, pressure } = decode(configure, body, kind, "", "command");
      draft.power = power;
      draft.pressure = pressure;
      break;
    }
    case "socket": {
      switchSocket(draft, catalog, decode(socket, body, kind, "", "command"));
      break;
    }
    case "accept": {
      if (!acceptOrder(state, catalog, decode(accept, body, kind, "", "command"))) return previous;
      break;
    }
    case "cancel": {
      const { requestId } = decode(cancel, body, kind, "", "command");
      const order = draft.orders.find(row => row.id === requestId);
      if (!order || order.phase === "completed" || order.phase === "cancelled" || order.phase === "draining") return previous;
      order.phase = order.batch ? "draining" : "cancelled";
      order.reserves = {};
      break;
    }
    case "clear": {
      const { item, units } = decode(clear, body, kind, "", "command");
      const good = catalog.goods.get(item);
      const reserved = draft.orders.reduce((count, row) => count + (row.reserves[item] ?? 0), 0);
      if (!good || good.reusable || onHand(state, catalog, item) - reserved < units) {
        refuse("stock-reserved", "Only unreserved stock can be cleared.");
      }
      state.inventory = debit(state.inventory, good.legacyStock ?? item, String(units));
      break;
    }
    default: throw Error("Unsupported workshop command.");
  }
  draft.revision++;
  admit(state, catalog);
  return state;
}

export function workshopModules(catalog: Catalog, requires: readonly string[]): Module[] {
  const wood = [...catalog.goods.values()].find(good => good.legacyStock === "wood");
  const gather = builtins[1].handle;
  return [
    ...Object.keys(schema).map(command => ({
      id: `outpost:${command}`, requires,
      command: command as keyof typeof schema,
      handle: (state: Profile, input: Command) => mutate(state, catalog, input)
    })),
    { id: "outpost:advance", requires, command: "advance", advancesTime: true,
      handle: (state, input) => advanceWorkshop(workshop(state), input.nowMs, catalog) },
    { id: "outpost:gather", requires, command: "gather",
      handle(state, input) {
        if (input.kind !== "gather" || input.sourceId !== "forest-wood") throw Error("Unsupported source.");
        if (!wood) refuse("source-unavailable", "No Forest wood slot is installed.");
        if (onHand(state, catalog, wood.id) >= Number(wood.capacity)) refuse("output-full", "Make room for Wood.");
        const { workshop: draft } = workshop(state);
        return { ...gather(state, input), workshop: { ...draft, revision: draft.revision + 1 } };
      } }
  ];
}
