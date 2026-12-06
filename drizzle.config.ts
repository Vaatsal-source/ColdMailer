import { defineConfig } from "drizzle-kit";

// drizzle-kit does not read .env.local by itself.
try {
  process.loadEnvFile(".env.local");
} catch {
  // In CI the variables come from the environment.
}

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  casing: "snake_case",
  // Migrations use the direct (unpooled) connection.
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED! },
});
