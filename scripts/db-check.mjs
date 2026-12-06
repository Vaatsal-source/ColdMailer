// Verifies the DATABASE_URL pooled connection and that migrations created our tables.
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set (run with --env-file=.env.local)");

const pool = new pg.Pool({ connectionString: url, max: 1 });
const { rows: tables } = await pool.query(
  "select table_name from information_schema.tables where table_schema='public' order by 1",
);
const { rows: now } = await pool.query("select now() as now, current_database() as db");
console.log("db:", now[0].db, "| server time:", now[0].now.toISOString());
console.log("public tables:", tables.map((t) => t.table_name).join(", "));
await pool.end();
