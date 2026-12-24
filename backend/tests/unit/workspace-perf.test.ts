import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import { sendJsonWithEtag } from "../../src/shared/http/etag.js";
import { accountListQuery } from "../../src/modules/users/accounts.schemas.js";

describe("sendJsonWithEtag", () => {
  it("returns 200 with strong ETag and 304 Not Modified when If-None-Match matches", async () => {
    const app = express();
    let version = 1;
    app.get("/test", (req, res) => {
      sendJsonWithEtag(req, res, { version, items: ["a", "b"] }, "private, no-cache");
    });

    const first = await request(app).get("/test");
    expect(first.status).toBe(200);
    expect(first.headers.etag).toMatch(/^"[A-Za-z0-9_-]{24}"$/);
    expect(first.headers.vary).toContain("Cookie");
    expect(first.headers["cache-control"]).toBe("private, no-cache");
    expect(first.body).toEqual({ version: 1, items: ["a", "b"] });

    const second = await request(app).get("/test").set("If-None-Match", first.headers.etag!);
    expect(second.status).toBe(304);
    expect(second.text).toBe("");

    // Weak ETag header from proxies still matches cleanly.
    const weak = await request(app).get("/test").set("If-None-Match", `W/${first.headers.etag}`);
    expect(weak.status).toBe(304);

    // Payload change yields a new ETag and 200.
    version = 2;
    const third = await request(app).get("/test").set("If-None-Match", first.headers.etag!);
    expect(third.status).toBe(200);
    expect(third.headers.etag).not.toBe(first.headers.etag);
    expect(third.body.version).toBe(2);
  });
});

describe("accountListQuery pageSize cap", () => {
  it("allows up to 500 accounts in one page so directories load in a single round-trip", () => {
    expect(accountListQuery.parse({ pageSize: "500" }).pageSize).toBe(500);
    expect(accountListQuery.safeParse({ pageSize: "501" }).success).toBe(false);
  });
});
