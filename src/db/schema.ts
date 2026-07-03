/**
 * Database schema (Drizzle + SQLite) — mirrors docs/design.md §3.
 *
 * Two axes, deliberately separated:
 *  - Config (programs -> templates -> exerciseSlots): the editable plan.
 *  - History (workoutSessions -> setLogs): immutable facts of what was lifted.
 *
 * IDs are app-generated text UUIDs (not autoincrement) so JSON export/import can
 * merge across devices without primary-key collisions.
 */
import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { relations } from 'drizzle-orm';

export type EquipmentType = 'barbell' | 'dumbbell' | 'machine' | 'bodyweight' | 'cable';
export type WarmupScheme = 'none' | 'ramp' | 'custom';
export type SessionStatus = 'active' | 'completed' | 'abandoned';
export type WeightUnit = 'kg' | 'lb';

// --- Config axis -----------------------------------------------------------

export const programs = sqliteTable('programs', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  archivedAt: integer('archived_at', { mode: 'timestamp_ms' }),
});

export const templates = sqliteTable('templates', {
  id: text('id').primaryKey(),
  /** Null = a reusable "library" template (not attached to a program). */
  programId: text('program_id').references(() => programs.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  /** Position in the rotation sequence ("next workout" logic). */
  orderIndex: integer('order_index').notNull(),
  /** 0=Sun .. 6=Sat. A soft nudge, not a hard gate. */
  goalWeekday: integer('goal_weekday'),
  /** Auto-appended to every session (e.g. "Abs — every session"). */
  alwaysInclude: integer('always_include', { mode: 'boolean' }).notNull().default(false),
  notes: text('notes'),
});

export const exercises = sqliteTable('exercises', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** Muscle group, e.g. "Legs (quads)" — from the exrx taxonomy. */
  category: text('category'),
  /** Deep-link to the exrx.net page for instructions. */
  exrxUrl: text('exrx_url'),
  equipmentType: text('equipment_type').$type<EquipmentType>(),
  isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
  /** Soft-delete: hidden from the bank/picker but kept so history/graphs keep the name. */
  hidden: integer('hidden', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const exerciseSlots = sqliteTable('exercise_slots', {
  id: text('id').primaryKey(),
  templateId: text('template_id')
    .notNull()
    .references(() => templates.id, { onDelete: 'cascade' }),
  exerciseId: text('exercise_id')
    .notNull()
    .references(() => exercises.id, { onDelete: 'restrict' }),
  orderIndex: integer('order_index').notNull(),
  sets: integer('sets').notNull(),
  /** Bottom of range / reset target after a weight jump. */
  floorReps: integer('floor_reps').notNull(),
  /** Top of range; all sets reaching it triggers a weight increase. */
  maxReps: integer('max_reps').notNull(),
  restSeconds: integer('rest_seconds').notNull(),
  weightIncrement: real('weight_increment').notNull(),
  /** Seed weight for the very first session. */
  startingWeight: real('starting_weight'),
  deloadAfterStalls: integer('deload_after_stalls').notNull().default(3),
  deloadPercent: real('deload_percent').notNull().default(10),
  warmupScheme: text('warmup_scheme').$type<WarmupScheme>().notNull().default('none'),
  /** JSON array for 'custom' warmups: [{ pct?, weight?, reps }]. */
  warmupSets: text('warmup_sets', { mode: 'json' }).$type<unknown[]>(),
  notes: text('notes'),
});

// --- History axis ----------------------------------------------------------

export const workoutSessions = sqliteTable('workout_sessions', {
  id: text('id').primaryKey(),
  programId: text('program_id').references(() => programs.id, { onDelete: 'set null' }),
  templateId: text('template_id').references(() => templates.id, { onDelete: 'set null' }),
  startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
  completedAt: integer('completed_at', { mode: 'timestamp_ms' }),
  status: text('status').$type<SessionStatus>().notNull().default('active'),
});

export const setLogs = sqliteTable('set_logs', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .notNull()
    .references(() => workoutSessions.id, { onDelete: 'cascade' }),
  /** For progression + grouping. */
  exerciseSlotId: text('exercise_slot_id').references(() => exerciseSlots.id, {
    onDelete: 'set null',
  }),
  /** Denormalized snapshot so history survives slot/exercise deletion. */
  exerciseId: text('exercise_id').references(() => exercises.id, { onDelete: 'set null' }),
  setIndex: integer('set_index').notNull(),
  weight: real('weight').notNull(),
  reps: integer('reps').notNull(),
  isWarmup: integer('is_warmup', { mode: 'boolean' }).notNull().default(false),
  restStartedAt: integer('rest_started_at', { mode: 'timestamp_ms' }),
  restDuration: integer('rest_duration'),
  /** Session-level dynamic superset grouping; null when solo. */
  supersetGroupId: text('superset_group_id'),
  completedAt: integer('completed_at', { mode: 'timestamp_ms' }).notNull(),
});

// --- Global settings (single row) -----------------------------------------

export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey().default(1),
  units: text('units').$type<WeightUnit>().notNull().default('kg'),
  defaultRestSeconds: integer('default_rest_seconds').notNull().default(120),
  vibrateOnRestEnd: integer('vibrate_on_rest_end', { mode: 'boolean' }).notNull().default(true),
  /** The program Home starts workouts from; null falls back to first non-archived. */
  activeProgramId: text('active_program_id'),
  /** For JSON export/import backward compatibility (design.md §10). */
  schemaVersion: integer('schema_version').notNull().default(1),
});

// --- Relations (for typed relational queries) -----------------------------

export const programsRelations = relations(programs, ({ many }) => ({
  templates: many(templates),
}));

export const templatesRelations = relations(templates, ({ one, many }) => ({
  program: one(programs, { fields: [templates.programId], references: [programs.id] }),
  slots: many(exerciseSlots),
}));

export const exercisesRelations = relations(exercises, ({ many }) => ({
  slots: many(exerciseSlots),
}));

export const exerciseSlotsRelations = relations(exerciseSlots, ({ one, many }) => ({
  template: one(templates, { fields: [exerciseSlots.templateId], references: [templates.id] }),
  exercise: one(exercises, { fields: [exerciseSlots.exerciseId], references: [exercises.id] }),
  setLogs: many(setLogs),
}));

export const workoutSessionsRelations = relations(workoutSessions, ({ one, many }) => ({
  program: one(programs, { fields: [workoutSessions.programId], references: [programs.id] }),
  template: one(templates, { fields: [workoutSessions.templateId], references: [templates.id] }),
  setLogs: many(setLogs),
}));

export const setLogsRelations = relations(setLogs, ({ one }) => ({
  session: one(workoutSessions, {
    fields: [setLogs.sessionId],
    references: [workoutSessions.id],
  }),
  slot: one(exerciseSlots, {
    fields: [setLogs.exerciseSlotId],
    references: [exerciseSlots.id],
  }),
  exercise: one(exercises, { fields: [setLogs.exerciseId], references: [exercises.id] }),
}));

// Convenience row types.
export type Program = typeof programs.$inferSelect;
export type Template = typeof templates.$inferSelect;
export type Exercise = typeof exercises.$inferSelect;
export type ExerciseSlot = typeof exerciseSlots.$inferSelect;
export type WorkoutSession = typeof workoutSessions.$inferSelect;
export type SetLog = typeof setLogs.$inferSelect;
export type Settings = typeof settings.$inferSelect;
