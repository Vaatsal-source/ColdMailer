import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * Pooled node-postgres connection, as Neon recommends for Vercel Fluid compute.
 * The pool is cached on globalThis so dev hot-reloads don't open new pools.
 */
const globalForDb = globalThis as unknown as { pool?: Pool };

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({ connectionString, max: 5 });
  attachDatabasePool(pool);
  return pool;
}

const pool = (globalForDb.pool ??= createPool());

export const db = drizzle(pool, { schema, casing: "snake_case" });
export { schema };
