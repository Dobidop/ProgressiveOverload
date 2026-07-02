import type { Config } from 'drizzle-kit';

// Generates SQL migrations from src/db/schema.ts for expo-sqlite.
// Run: npx drizzle-kit generate
// Migrations are then applied on app start via drizzle's useMigrations hook
// (wiring added when persistence is first used — see docs/design.md §3).
export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  driver: 'expo',
} satisfies Config;
