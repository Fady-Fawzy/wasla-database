import "dotenv/config";
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { disconnectDatabase, getDatabase } from "../src/config/database.js";
import { parseEnv } from "../src/config/env.js";

/** Loads the fixed catalogue in database/materials-catalogue.sql (`npm run db:materials`). Safe to run again. */
async function main(): Promise<void> {
  const db = getDatabase(parseEnv());
  const source = readFileSync(new URL("../../database/materials-catalogue.sql", import.meta.url), "utf8");
  await db.execute(sql.raw(source));
  const { rows } = await db.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM dbo."Material"`);
  console.info(`${rows[0]!.n} materials are in the catalogue.`);
}

main()
  .catch((error: unknown) => {
    console.error("Loading the materials catalogue failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
