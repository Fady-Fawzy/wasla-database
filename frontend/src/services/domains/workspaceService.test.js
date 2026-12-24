import test from "node:test";
import assert from "node:assert/strict";
import { createApiClient } from "../api/apiClient.js";
import { clearResourceCache } from "../../utils/resourceCache.js";
import { loadWorkspace } from "./workspaceService.js";

const PROD_ENV = { DEV: false, PROD: true, VITE_FORCE_API_MODE: "true", VITE_DISABLE_SCHEMA_PREVIEW: "true" };

test("loadWorkspace fetches materials once, caches them, and reuses payload on 304 Not Modified", async () => {
  clearResourceCache();
  const requests = [];
  const sampleMaterials = { items: [{ code: "ST-016", name: "Steel", unitOfMeasure: "t" }], total: 1, page: 1, pageSize: 1000 };
  const sampleAdminPayload = (withMaterials) => ({
    role: "Administrator",
    users: { items: [], total: 0 },
    projects: { items: [], total: 0 },
    inspections: { items: [], total: 0 },
    ...(withMaterials ? { materials: sampleMaterials } : {}),
    warehouses: { items: [], total: 0 },
    companyRequests: { items: [], total: 0 },
    payments: { items: [], total: 0 },
    complaints: { items: [], total: 0 },
    messages: { items: [], total: 0 },
    workRequests: { items: [], total: 0 },
    quotations: { items: [], total: 0 },
    tasks: { items: [], total: 0 },
    supplierOffers: { items: [], total: 0 },
    warehouseStock: { items: [], total: 0 },
    projectStock: { items: [], total: 0 },
    projectRequests: { items: [], total: 0 },
    transfers: { items: [], total: 0 },
    movement: { suggestions: [], shortages: [], awaitingDecision: [] },
  });

  const client = createApiClient({
    baseUrl: "http://localhost:5080",
    fetchImpl: async (url, init) => {
      requests.push({ url, ifNoneMatch: init.headers["If-None-Match"] ?? null });
      if (url.includes("includeMaterials=false") && init.headers["If-None-Match"] === '"delta-etag-1"') {
        return { ok: false, status: 304, headers: { get: (k) => (k.toLowerCase() === "etag" ? '"delta-etag-1"' : null) } };
      }
      const isDelta = url.includes("includeMaterials=false");
      return {
        ok: true,
        status: 200,
        headers: {
          get: (k) => {
            const low = k.toLowerCase();
            if (low === "content-type") return "application/json";
            if (low === "etag") return isDelta ? '"delta-etag-1"' : '"full-etag-1"';
            return null;
          },
        },
        json: async () => sampleAdminPayload(!isDelta),
      };
    },
  });

  // 1st call: fetches full workspace including materials
  const first = await loadWorkspace(1, { mode: "api", environment: PROD_ENV, client });
  assert.equal(first.materials.length, 1);
  assert.equal(first.materials[0].code, "ST-016");

  // 2nd call: omits materials (cached in memory) -> gets delta-etag-1
  const second = await loadWorkspace(1, { mode: "api", environment: PROD_ENV, client });
  assert.equal(second.materials.length, 1);
  assert.equal(requests[1].url, "http://localhost:5080/api/v1/workspace?includeMaterials=false");

  // 3rd call: sends If-None-Match: "delta-etag-1" -> gets 304 Not Modified and still returns full mapped workspace
  const third = await loadWorkspace(1, { mode: "api", environment: PROD_ENV, client });
  assert.equal(requests[2].ifNoneMatch, '"delta-etag-1"');
  assert.equal(third.materials.length, 1);
  assert.deepEqual(third.truncated, []);

  clearResourceCache();
});
