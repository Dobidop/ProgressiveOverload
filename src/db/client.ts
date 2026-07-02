/**
 * Drizzle client backed by expo-sqlite (on-device, offline-first).
 *
 * NOTE: this module imports native modules and only runs inside the app (not in
 * the vitest/node runner). The pure domain layer under src/domain never imports it.
 */
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';
import * as schema from './schema';

const DB_NAME = 'progressive-overload.db';

const expoDb = openDatabaseSync(DB_NAME, { enableChangeListener: true });
// Enforce the foreign-key cascades declared in the schema (off by default in SQLite).
expoDb.execSync('PRAGMA foreign_keys = ON;');

export const db = drizzle(expoDb, { schema });
export { schema };
