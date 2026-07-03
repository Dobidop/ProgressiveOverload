/**
 * JSON export / import backup (design.md §10).
 *
 * Export serializes every table into a versioned envelope and shares it via the
 * OS share sheet. Import is a full restore: it validates the envelope, wipes the
 * current data, and inserts the file's rows. IDs are app-generated so a restore
 * is a faithful snapshot, not a merge.
 *
 * Date columns are stored as epoch-ms numbers in the file and rebuilt into Date
 * objects on import (Drizzle's timestamp columns expect Date instances).
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { db } from './client';
import {
  exerciseSlots,
  exercises,
  programs,
  setLogs,
  settings,
  templates,
  workoutSessions,
} from './schema';

export const EXPORT_VERSION = 1;
const APP_TAG = 'ProgressiveOverload';

type Row = Record<string, unknown>;

const DATE_FIELDS = {
  programs: ['createdAt', 'archivedAt'],
  exercises: ['createdAt'],
  workoutSessions: ['startedAt', 'completedAt'],
  setLogs: ['restStartedAt', 'completedAt'],
} as const;

function datesToMs(rows: Row[], fields: readonly string[]): Row[] {
  return rows.map((r) => {
    const o = { ...r };
    for (const f of fields) if (o[f] instanceof Date) o[f] = (o[f] as Date).getTime();
    return o;
  });
}

function msToDates(rows: Row[], fields: readonly string[]): Row[] {
  return rows.map((r) => {
    const o = { ...r };
    for (const f of fields) if (typeof o[f] === 'number') o[f] = new Date(o[f] as number);
    return o;
  });
}

export async function buildBackupJson(): Promise<string> {
  const data = {
    exercises: datesToMs(await db.select().from(exercises), DATE_FIELDS.exercises),
    programs: datesToMs(await db.select().from(programs), DATE_FIELDS.programs),
    templates: await db.select().from(templates),
    exerciseSlots: await db.select().from(exerciseSlots),
    workoutSessions: datesToMs(await db.select().from(workoutSessions), DATE_FIELDS.workoutSessions),
    setLogs: datesToMs(await db.select().from(setLogs), DATE_FIELDS.setLogs),
    settings: await db.select().from(settings),
  };
  return JSON.stringify(
    { app: APP_TAG, version: EXPORT_VERSION, exportedAt: new Date().toISOString(), data },
    null,
    2,
  );
}

/** Write the backup to a cache file and open the share sheet. */
export async function exportBackup(): Promise<void> {
  const json = await buildBackupJson();
  const stamp = new Date().toISOString().slice(0, 10);
  const file = new File(Paths.cache, `progressive-overload-backup-${stamp}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(json);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Export Progressive Overload backup',
    });
  }
}

interface Envelope {
  app?: string;
  version?: number;
  data?: Record<string, Row[]>;
}

/** Pick a backup file and restore it (replacing all current data). */
export async function importBackupFromFile(): Promise<'ok' | 'cancelled'> {
  const res = await DocumentPicker.getDocumentAsync({
    type: 'application/json',
    copyToCacheDirectory: true,
  });
  if (res.canceled) return 'cancelled';
  const uri = res.assets[0]?.uri;
  if (!uri) return 'cancelled';

  const text = await new File(uri).text();
  const env = JSON.parse(text) as Envelope;
  if (env.app !== APP_TAG) throw new Error('That file is not a Progressive Overload backup.');
  if ((env.version ?? 0) > EXPORT_VERSION) {
    throw new Error('This backup was created by a newer version of the app.');
  }

  await restore(env.data ?? {});
  return 'ok';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function insertAll(table: any, rows: Row[]): Promise<void> {
  if (rows.length > 0) await db.insert(table).values(rows);
}

async function restore(d: Record<string, Row[]>): Promise<void> {
  // Delete children first (FKs are enforced).
  await db.delete(setLogs);
  await db.delete(workoutSessions);
  await db.delete(exerciseSlots);
  await db.delete(templates);
  await db.delete(programs);
  await db.delete(exercises);
  await db.delete(settings);

  // Insert parents first.
  await insertAll(exercises, msToDates(d.exercises ?? [], DATE_FIELDS.exercises));
  await insertAll(programs, msToDates(d.programs ?? [], DATE_FIELDS.programs));
  await insertAll(templates, d.templates ?? []);
  await insertAll(exerciseSlots, d.exerciseSlots ?? []);
  await insertAll(workoutSessions, msToDates(d.workoutSessions ?? [], DATE_FIELDS.workoutSessions));
  await insertAll(setLogs, msToDates(d.setLogs ?? [], DATE_FIELDS.setLogs));
  await insertAll(settings, d.settings ?? []);
}
