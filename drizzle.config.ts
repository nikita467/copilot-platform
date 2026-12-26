import { defineConfig } from "drizzle-kit";

import { readDatabaseUrl } from "./src/lib/db/env";
import { loadLocalEnv } from "./src/lib/db/load-env";

// drizzle-kit, в отличие от Next.js, сам env-файлы не читает.
loadLocalEnv();

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/modules/*/schema.ts",
  out: "./src/lib/db/migrations",
  dbCredentials: { url: readDatabaseUrl() },
  strict: true,
  verbose: true,
});
