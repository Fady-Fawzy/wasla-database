import assert from "node:assert/strict";
import test from "node:test";
import { clearResourceCache } from "../../utils/resourceCache.js";
import { normalizePage } from "./serviceRuntime.js";
import { loadWorkspace } from "./workspaceService.js";

const page = (...items) => ({ items, total: items.length, page: 1, pageSize: 20 });
// Two rows each: a list position passed on by mistake is 0 for the first row and 1 for the second.
const rows = (row) => page({ id: 1, ...row }, { id: 2, ...row });

const everyList = {
  users: rows({ userId: 1, name: "Salma", email: "s@wasla.test", role: "Client", accStatus: "Active" }),
  workers: rows({ userId: 1, name: "Tarek", role: "Worker" }),
  engineers: rows({ userId: 1, name: "Omar", role: "Engineer" }),
  contacts: rows({ userId: 1, name: "Omar", role: "Engineer" }),
  workRequests: rows({ title: "Boundary wall", status: "Pending", clientId: 7, clientName: "Salma" }),
  quotations: rows({ workRequestId: 1, status: "Sent" }),
  projects: rows({ name: "East Cairo", status: "In progress" }),
  inspections: rows({ status: "Scheduled" }),
  tasks: rows({ name: "Pour slab", status: "In progress" }),
  materials: rows({ code: "ST-016", name: "Steel" }),
  warehouses: rows({ name: "Central" }),
  companyRequests: rows({ status: "Open", items: [] }),
  supplierOffers: rows({ status: "Submitted", items: [] }),
  payments: rows({ ref: "PAY-1", status: "Pending" }),
  complaints: rows({ status: "Open", description: "Delay" }),
  warehouseStock: rows({ warehouseId: 1, materialCode: "ST-016" }),
  projectStock: rows({ projectId: 1, materialCode: "ST-016" }),
  projectRequests: rows({ projectId: 1, status: "Pending", items: [] }),
  transfers: rows({ type: "Warehouse to Project", status: "Pending", items: [] }),
  messages: page(),
  movement: { suggestions: [], shortages: [], awaitingDecision: [] },
  catalog: { items: [] },
  assignment: { worker: { userId: 1, name: "Tarek", role: "Worker" }, assignedTask: null, project: null },
};

test("a list mapper receives the row alone, never its position", () => {
  const seen = [];
  const mapper = (...args) => seen.push(args.length);
  normalizePage({ items: ["a", "b"] }, mapper);
  normalizePage(["a", "b"], mapper);
  assert.deepEqual(seen, [1, 1, 1, 1]);
});

for (const role of ["Administrator", "Client", "Engineer", "Supplier", "Worker"]) {
  test(`${role}: the workspace loads when every list has rows`, async () => {
    clearResourceCache();
    const client = { requestWithMeta: async () => ({ status: 200, etag: null, data: { role, ...everyList } }) };
    const workspace = await loadWorkspace(7, { mode: "api", client });
    if (workspace.workRequests) {
      const list = workspace.workRequests.items ?? workspace.workRequests;
      assert.deepEqual(list.map((r) => r.clientName), ["Salma", "Salma"]);
    }
  });
}
