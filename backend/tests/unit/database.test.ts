import { describe, expect, it } from "vitest";
import { createDatabase } from "../../src/config/database.js";

describe("createDatabase", () => {
  it("survives an idle connection being closed by the server", async () => {
    const db = createDatabase("postgresql://nobody@127.0.0.1:1/none");
    // node-postgres emits this when an idle connection drops; unhandled, it would end the process.
    expect(() => db.$client.emit("error", new Error("terminating connection"), {} as never)).not.toThrow();
    await db.$client.end();
  });
});
