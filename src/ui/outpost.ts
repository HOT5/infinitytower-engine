import { Recovery, startOutpost, type Outpost } from "../state/outpost";
import { selectOutpost } from "../state/outpost-view";
import type { Blocker } from "../engine/next/feature-contract";

const saveKey = "infiniti-tower:outpost:1";
const clock = () => Math.floor(Date.now() / 1000) * 1000;
const recipes = {
  winding: "dawn:recipe/winding", parallel: "field:recipe/parallel-winding",
  strip: "dawn:recipe/strip", coolant: "dawn:recipe/coolant"
} as const;

function element<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}

function copy(id: string, value: string) {
  const node = element(id);
  if (node.textContent !== value) node.textContent = value;
}

const screen = element("workshop");
const status = element("save-state");
const notice = element("notice");
const power = element<HTMLSelectElement>("power");
const pressure = element<HTMLSelectElement>("pressure");
const socket = document.querySelector<HTMLButtonElement>('[data-action="socket"]')!;
const orderList = element("order-list");
const template = element<HTMLTemplateElement>("order-template");
const inventoryRows = new Map<string, HTMLDivElement>();
const orderRows = new Map<string, HTMLLIElement>();
const tower = [...document.querySelectorAll<HTMLElement>("[data-lane]")];

let game: Outpost | undefined;
let current: string | null = null;
let stopped = false;
let busy = false;

function save(next: string) {
  if (localStorage.getItem(saveKey) !== current) throw Error("The workshop changed in another tab. Reload this tab to continue.");
  localStorage.setItem(saveKey, next);
  current = next;
}

function fail(error: unknown) {
  stopped = true;
  status.textContent = "Save paused";
  screen.hidden = true;
  element("recovery").hidden = false;
  copy("recovery-reason", error instanceof Error ? error.message : "The workshop could not be opened.");
  if (error instanceof Recovery) {
    const link = element<HTMLAnchorElement>("export");
    link.href = URL.createObjectURL(new Blob([error.raw], { type: "application/json" }));
    element("recovery-hint").hidden = false;
    link.hidden = false;
  }
}

function lock<T>(operation: () => T) {
  return navigator.locks ? navigator.locks.request(saveKey, () => operation()) : Promise.resolve().then(operation);
}

function show(blocker?: Blocker, message = "") {
  const next = blocker?.detail ?? message;
  if (notice.textContent !== next) notice.textContent = next;
  notice.hidden = !next;
}

function boot() {
  current = localStorage.getItem(saveKey);
  const target = clock();
  game = startOutpost(target, current ?? undefined);
  const elapsed = Math.max(0, target - game.state.cursorMs);
  if (elapsed) {
    game.advance(target, save);
    const seconds = elapsed / 1000;
    show(undefined, `Resumed · ${seconds.toLocaleString("en")} seconds processed.`);
  } else if (current === null) {
    save(game.bytes());
  }
  screen.inert = false;
  status.textContent = "Saved on this device";
  render(game, true);
}

function update(action?: (game: Outpost) => Blocker | undefined) {
  if (stopped || !game || (!action && busy)) return;
  busy = true;
  void lock(() => {
    if (stopped || !game) return;
    if (localStorage.getItem(saveKey) !== current) throw Error("The workshop changed in another tab. Reload this tab to continue.");
    const now = Math.max(clock(), game.state.cursorMs);
    const previous = game.state;
    if (now > previous.cursorMs) game.advance(now, save);
    if (action) show(action(game));
    if (action || previous !== game.state) render(game);
  }).catch(fail).finally(() => { busy = false; });
}

type View = ReturnType<typeof selectOutpost>;

function renderStock(view: View) {
  for (const item of view.inventory) {
    if (item.id === "dawn:item/reed-strip" && !item.count) continue;
    let row = inventoryRows.get(item.id);
    if (!row) {
      row = document.createElement("div");
      row.className = "stock";
      row.dataset.item = item.id;
      const label = document.createElement("dt");
      label.textContent = item.label;
      row.append(label, document.createElement("dd"));
      element("inventory").append(row);
      inventoryRows.set(item.id, row);
    }
    const count = row.querySelector("dd")!;
    const formatted = item.medium === "fluid" ? `${item.count} mL` : String(item.count);
    const held = item.reserved ? `${item.reserved} reserved` : "";
    if (count.dataset.count !== formatted || count.dataset.note !== held) {
      count.dataset.count = formatted;
      count.dataset.note = held;
      count.textContent = formatted;
      if (held) {
        const small = document.createElement("small");
        small.textContent = held;
        count.append(small);
      }
    }
  }
}

function renderOrders(view: View) {
  const open = view.orders.filter(order => order.open);
  copy("order-count", open.length ? `${open.length} open` : "");
  element("no-orders").hidden = Boolean(view.orders.length);
  const retained = new Set(view.orders.map(order => order.id));
  for (const [id, row] of orderRows) if (!retained.has(id)) {
    row.remove();
    orderRows.delete(id);
  }
  let position = orderList.firstElementChild;
  for (const order of view.orders) {
    let row = orderRows.get(order.id);
    if (!row) {
      row = template.content.firstElementChild!.cloneNode(true) as HTMLLIElement;
      row.dataset.order = order.id;
      row.querySelector("h3")!.textContent = `${order.name} · ${order.id.replace("order-", "#")}`;
      const cancel = row.querySelector("button")!;
      cancel.dataset.cancel = order.id;
      cancel.setAttribute("aria-label", `Cancel ${order.name.toLowerCase()} ${order.id.replace("order-", "")}`);
      orderRows.set(order.id, row);
    }
    if (row !== position) orderList.insertBefore(row, position);
    position = row.nextElementSibling;
    row.dataset.status = order.status;
    row.querySelector(".order-status")!.textContent = order.status;
    row.querySelector(".order-detail")!.textContent = [order.task, order.blocker?.detail ??
      (order.remaining === undefined ? "" : `${order.remaining}s of work left`)].filter(Boolean).join(" · ");
    const progress = row.querySelector("progress")!;
    progress.hidden = order.progress === undefined;
    progress.max = order.total ?? 1;
    progress.value = order.progress ?? 0;
    progress.setAttribute("aria-label", `${order.name} work progress`);
    row.querySelector("button")!.hidden = !order.cancellable;
  }
}

function render(game: Outpost, booted = false) {
  const view = selectOutpost(game);
  power.value = String(view.power);
  pressure.value = String(view.pressure);
  const wood = view.inventory.find(good => good.legacyStock === "wood")!;
  copy("wood-count", `${wood.count} wood`);
  const winding = view.inventory.find(good => good.id === "dawn:item/winding")!;
  document.querySelector(".page-title p")!.textContent = winding.count > 0
    ? `${winding.count} sealed ${winding.count === 1 ? "winding" : "windings"} in stock. Compare regular and read-only orders.`
    : "Make your first sealed winding.";
  const circuitInstalled = view.unit?.machine === "laminator";
  socket.textContent = circuitInstalled ? "Remove circuit" : "Install circuit";
  socket.setAttribute("aria-disabled", String(Boolean(view.holders.length)));
  copy("socket-note", view.holders.length ? `Installed · ${view.holders.length} ${view.holders.length === 1 ? "holder" : "holders"}`
    : circuitInstalled ? "Installed · available for reuse" : "Winding circuit in tool stock.");
  const offer = game.quote(recipes.winding);
  copy("quote-note", offer.blocker?.detail ?? "Uses 2 strips and 50 mL coolant. Makes missing inputs as needed.");

  const laneOrders = view.orders.filter(order => order.machine === "laminator" && order.lane !== undefined);
  for (const [index, lights] of tower.entries()) lights.dataset.status = laneOrders.find(order => order.lane === index)?.status ?? "Idle";
  copy("tower-status", laneOrders.length ? `${laneOrders.length}/2 lanes held` : "Idle");
  copy("tower-caption", laneOrders.length ? tower.map((lights, index) => `Lane ${index + 1} ${lights.dataset.status!.toLowerCase()}`).join(" · ")
    : "Both lanes idle.");

  renderStock(view);
  renderOrders(view);
  if (booted) {
    copy("feature-intro", `${view.features.filter(feature => feature.enabled).length} features loaded. Both winding recipes use the discovered pressure rule.`);
    const list = element("feature-list");
    for (const feature of view.features) {
      const row = document.createElement("li");
      row.textContent = `${feature.label} ${feature.release}${feature.reason ? ` · ${feature.reason}` : ""}`;
      if (feature.rules.length) row.textContent += ` · ${feature.rules.map(rule => rule.label).join(", ")}`;
      list.append(row);
    }
    const note = view.references[0];
    element("reference").hidden = !note;
    if (note) copy("reference-note", note.detail);
  }
}

screen.addEventListener("click", event => {
  const button = (event.target as Element).closest("button");
  if (!button) return;
  const { action, cancel, clear } = button.dataset;
  if (cancel) update(game => game.send({ kind: "cancel", requestId: cancel }, save));
  else if (clear) update(game => game.send({ kind: "clear", item: clear, units: clear.includes(":fluid/") ? 40 : 1 }, save));
  else if (action === "gather") update(game => game.send({ kind: "gather", sourceId: "forest-wood" }, save));
  else if (action === "socket") update(game => game.send({
    kind: "socket", unit: "winding-key", machine: game.state.workshop.units["winding-key"]?.machine ? null : "laminator"
  }, save));
  else if (action && Object.hasOwn(recipes, action)) update(game => {
    const offer = game.quote(recipes[action as keyof typeof recipes]);
    return game.accept(offer, `order-${game.state.workshop.nextOrder}`, save);
  });
});

screen.addEventListener("keydown", event => {
  if (event.repeat && (event.key === " " || event.key === "Enter") && event.target instanceof HTMLButtonElement) {
    event.preventDefault();
  }
});

for (const select of [power, pressure]) select.addEventListener("change", () => {
  const configured = { kind: "configure", power: Number(power.value), pressure: Number(pressure.value) } as const;
  update(game => game.send(configured, save));
});

window.addEventListener("storage", event => {
  if (event.key === saveKey && event.newValue !== current) fail(Error("The workshop changed in another tab. Reload this tab to continue."));
});
window.setInterval(() => {
  if (game?.state.workshop.orders.some(order => order.batch || order.phase === "queued")) update();
}, 300);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && game?.state.workshop.orders.some(order => order.batch || order.phase === "queued")) update();
});
void lock(boot).catch(fail);
