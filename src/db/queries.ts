/**
 * Data-access layer. Keeps SQL/Drizzle out of the screens and maps rows into the
 * shapes the domain layer wants (e.g. buildSlotHistory -> suggestSession).
 */
import { and, asc, count, desc, eq, isNull } from 'drizzle-orm';
import { db } from './client';
import {
  exerciseSlots,
  exercises,
  programs,
  setLogs,
  settings,
  templates,
  workoutSessions,
  type EquipmentType,
  type Exercise,
  type ExerciseSlot,
  type Program,
  type Template,
  type WarmupScheme,
  type WeightUnit,
} from './schema';
import { newId } from './id';
import { seedExerciseBank, seedIfEmpty } from './seed';
import { buildSlotHistory, type SlotSetRow } from '../domain/history';
import type { SessionResult } from '../domain/progression';
import {
  buildExerciseSeries,
  buildProgramSeries,
  type ExerciseSetRow,
  type ProgramPoint,
  type SeriesPoint,
} from '../domain/series';

async function getSettings() {
  const rows = await db.select().from(settings).limit(1);
  return rows[0];
}

/** The active program: the one settings points at (if present & not archived), else the first non-archived. */
export async function getActiveProgram(): Promise<Program | undefined> {
  const rows = await db.select().from(programs).orderBy(asc(programs.createdAt));
  const live = rows.filter((p) => p.archivedAt == null);
  const s = await getSettings();
  if (s?.activeProgramId) {
    const chosen = live.find((p) => p.id === s.activeProgramId);
    if (chosen) return chosen;
  }
  return live[0] ?? rows[0];
}

export interface SlotWithExercise extends ExerciseSlot {
  exerciseName: string;
  exrxUrl: string | null;
}

/** Templates in a program, in rotation order, excluding always-include ones. */
export async function getRotationTemplates(programId: string) {
  return db
    .select()
    .from(templates)
    .where(and(eq(templates.programId, programId), eq(templates.alwaysInclude, false)))
    .orderBy(asc(templates.orderIndex));
}

/**
 * The next template to do: the one after the most-recently-completed template in
 * rotation order, wrapping. Falls back to the first template. (always-include
 * templates are handled separately and excluded here.)
 */
export async function getNextTemplate(programId: string) {
  const rotation = await getRotationTemplates(programId);
  if (rotation.length === 0) return undefined;

  const lastCompleted = await db
    .select({ templateId: workoutSessions.templateId })
    .from(workoutSessions)
    .where(
      and(eq(workoutSessions.programId, programId), eq(workoutSessions.status, 'completed')),
    )
    .orderBy(desc(workoutSessions.completedAt))
    .limit(1);

  const lastId = lastCompleted[0]?.templateId;
  if (!lastId) return rotation[0];

  const idx = rotation.findIndex((t) => t.id === lastId);
  if (idx === -1) return rotation[0];
  return rotation[(idx + 1) % rotation.length];
}

export async function getSlotsForTemplate(templateId: string): Promise<SlotWithExercise[]> {
  const rows = await db
    .select({
      slot: exerciseSlots,
      exerciseName: exercises.name,
      exrxUrl: exercises.exrxUrl,
    })
    .from(exerciseSlots)
    .innerJoin(exercises, eq(exerciseSlots.exerciseId, exercises.id))
    .where(eq(exerciseSlots.templateId, templateId))
    .orderBy(asc(exerciseSlots.orderIndex));

  return rows.map((r) => ({ ...r.slot, exerciseName: r.exerciseName, exrxUrl: r.exrxUrl }));
}

export interface SessionSlotGroup {
  templateId: string;
  templateName: string;
  alwaysInclude: boolean;
  slots: SlotWithExercise[];
}

/**
 * The slot groups for a started workout: the chosen (main) day first, then every
 * "include in every session" day in the program appended after it (design.md §7).
 */
export async function getSessionSlotGroups(
  programId: string,
  mainTemplateId: string,
): Promise<SessionSlotGroup[]> {
  const groups: SessionSlotGroup[] = [];

  const main = await getTemplate(mainTemplateId);
  if (main) {
    groups.push({
      templateId: main.id,
      templateName: main.name,
      alwaysInclude: main.alwaysInclude,
      slots: await getSlotsForTemplate(main.id),
    });
  }

  const always = (await listTemplates(programId)).filter(
    (t) => t.alwaysInclude && t.id !== mainTemplateId,
  );
  for (const t of always) {
    groups.push({
      templateId: t.id,
      templateName: t.name,
      alwaysInclude: true,
      slots: await getSlotsForTemplate(t.id),
    });
  }

  return groups;
}

/** Prior working-set history for a slot, as SessionResult[] (oldest -> newest). */
export async function getSlotHistory(slotId: string): Promise<SessionResult[]> {
  const rows = await db
    .select({
      sessionId: setLogs.sessionId,
      sessionStartedAt: workoutSessions.startedAt,
      setIndex: setLogs.setIndex,
      weight: setLogs.weight,
      reps: setLogs.reps,
      isWarmup: setLogs.isWarmup,
    })
    .from(setLogs)
    .innerJoin(workoutSessions, eq(setLogs.sessionId, workoutSessions.id))
    .where(and(eq(setLogs.exerciseSlotId, slotId), eq(workoutSessions.status, 'completed')));

  const mapped: SlotSetRow[] = rows.map((r) => ({
    sessionId: r.sessionId,
    sessionStartedAt: (r.sessionStartedAt as Date).getTime(),
    setIndex: r.setIndex,
    weight: r.weight,
    reps: r.reps,
    isWarmup: r.isWarmup,
  }));
  return buildSlotHistory(mapped);
}

export async function createSession(programId: string, templateId: string): Promise<string> {
  const id = newId();
  await db.insert(workoutSessions).values({
    id,
    programId,
    templateId,
    startedAt: new Date(),
    status: 'active',
  });
  return id;
}

export interface LogSetInput {
  sessionId: string;
  exerciseSlotId: string;
  exerciseId: string;
  setIndex: number;
  weight: number;
  reps: number;
  isWarmup?: boolean;
  restDuration?: number;
}

export async function logSet(input: LogSetInput): Promise<void> {
  await db.insert(setLogs).values({
    id: newId(),
    sessionId: input.sessionId,
    exerciseSlotId: input.exerciseSlotId,
    exerciseId: input.exerciseId,
    setIndex: input.setIndex,
    weight: input.weight,
    reps: input.reps,
    isWarmup: input.isWarmup ?? false,
    restDuration: input.restDuration,
    completedAt: new Date(),
  });
}

export async function completeSession(sessionId: string): Promise<void> {
  await db
    .update(workoutSessions)
    .set({ status: 'completed', completedAt: new Date() })
    .where(eq(workoutSessions.id, sessionId));
}

export interface ActiveSession {
  id: string;
  programId: string | null;
  templateId: string | null;
  templateName: string | null;
}

/** The most recent in-progress (not completed/cancelled) session, if any. */
export async function getActiveSession(): Promise<ActiveSession | undefined> {
  const rows = await db
    .select({
      id: workoutSessions.id,
      programId: workoutSessions.programId,
      templateId: workoutSessions.templateId,
      templateName: templates.name,
    })
    .from(workoutSessions)
    .leftJoin(templates, eq(workoutSessions.templateId, templates.id))
    .where(eq(workoutSessions.status, 'active'))
    .orderBy(desc(workoutSessions.startedAt))
    .limit(1);
  return rows[0];
}

export interface LoggedSetRow {
  exerciseSlotId: string | null;
  setIndex: number;
  weight: number;
  reps: number;
  isWarmup: boolean;
}

/** Already-logged sets for a session (used to restore state when resuming). */
export async function getLoggedSetsForSession(sessionId: string): Promise<LoggedSetRow[]> {
  return db
    .select({
      exerciseSlotId: setLogs.exerciseSlotId,
      setIndex: setLogs.setIndex,
      weight: setLogs.weight,
      reps: setLogs.reps,
      isWarmup: setLogs.isWarmup,
    })
    .from(setLogs)
    .where(eq(setLogs.sessionId, sessionId));
}

/** Discard a session entirely: delete its logged sets and the session row. */
export async function cancelSession(sessionId: string): Promise<void> {
  await db.delete(setLogs).where(eq(setLogs.sessionId, sessionId));
  await db.delete(workoutSessions).where(eq(workoutSessions.id, sessionId));
}

// --- Builder: programs -----------------------------------------------------

export async function listPrograms(): Promise<Program[]> {
  return db.select().from(programs).orderBy(asc(programs.createdAt));
}

export async function getProgram(id: string): Promise<Program | undefined> {
  const rows = await db.select().from(programs).where(eq(programs.id, id)).limit(1);
  return rows[0];
}

export async function createProgram(name: string): Promise<string> {
  const id = newId();
  await db.insert(programs).values({ id, name, createdAt: new Date() });
  // Note: not auto-activated. Home falls back to the first non-archived program,
  // and the program editor offers an explicit "Set as active".
  return id;
}

export async function updateProgram(
  id: string,
  patch: { name?: string; description?: string | null },
): Promise<void> {
  await db.update(programs).set(patch).where(eq(programs.id, id));
}

export async function setProgramArchived(id: string, archived: boolean): Promise<void> {
  await db
    .update(programs)
    .set({ archivedAt: archived ? new Date() : null })
    .where(eq(programs.id, id));
}

export async function setActiveProgram(id: string): Promise<void> {
  await db
    .insert(settings)
    .values({ id: 1, activeProgramId: id })
    .onConflictDoUpdate({ target: settings.id, set: { activeProgramId: id } });
}

export async function getActiveProgramId(): Promise<string | undefined> {
  return (await getSettings())?.activeProgramId ?? undefined;
}

// --- Builder: templates ----------------------------------------------------

/** All templates in a program (including always-include), in order. */
export async function listTemplates(programId: string): Promise<Template[]> {
  return db
    .select()
    .from(templates)
    .where(eq(templates.programId, programId))
    .orderBy(asc(templates.orderIndex));
}

export async function getTemplate(id: string): Promise<Template | undefined> {
  const rows = await db.select().from(templates).where(eq(templates.id, id)).limit(1);
  return rows[0];
}

export async function createTemplate(programId: string, name: string): Promise<string> {
  const siblings = await listTemplates(programId);
  const orderIndex = siblings.reduce((max, t) => Math.max(max, t.orderIndex + 1), 0);
  const id = newId();
  await db.insert(templates).values({ id, programId, name, orderIndex });
  return id;
}

export async function updateTemplate(
  id: string,
  patch: { name?: string; goalWeekday?: number | null; alwaysInclude?: boolean; notes?: string | null },
): Promise<void> {
  await db.update(templates).set(patch).where(eq(templates.id, id));
}

export async function deleteTemplate(id: string): Promise<void> {
  await db.delete(templates).where(eq(templates.id, id));
}

export async function moveTemplate(id: string, direction: -1 | 1): Promise<void> {
  const t = await getTemplate(id);
  if (!t || t.programId == null) return;
  await swapOrder(await listTemplates(t.programId), id, direction, (rowId, orderIndex) =>
    db.update(templates).set({ orderIndex }).where(eq(templates.id, rowId)),
  );
}

// --- Template library (reusable templates, programId = null) ---------------

export async function listLibraryTemplates(): Promise<Template[]> {
  return db.select().from(templates).where(isNull(templates.programId)).orderBy(asc(templates.name));
}

export async function createLibraryTemplate(name: string): Promise<string> {
  const id = newId();
  await db.insert(templates).values({ id, programId: null, name, orderIndex: 0 });
  return id;
}

/** Deep-copy a library template (and its slots) into a program. Returns the new template id. */
export async function addTemplateFromLibrary(
  programId: string,
  libraryTemplateId: string,
): Promise<string> {
  const src = await getTemplate(libraryTemplateId);
  if (!src) throw new Error('Template not found');

  const siblings = await listTemplates(programId);
  const orderIndex = siblings.reduce((max, t) => Math.max(max, t.orderIndex + 1), 0);
  const templateId = newId();
  await db.insert(templates).values({
    id: templateId,
    programId,
    name: src.name,
    orderIndex,
    goalWeekday: src.goalWeekday,
    alwaysInclude: src.alwaysInclude,
    notes: src.notes,
  });

  const slots = await getSlotsForTemplate(libraryTemplateId);
  for (const s of slots) {
    await db.insert(exerciseSlots).values({
      id: newId(),
      templateId,
      exerciseId: s.exerciseId,
      orderIndex: s.orderIndex,
      sets: s.sets,
      floorReps: s.floorReps,
      maxReps: s.maxReps,
      restSeconds: s.restSeconds,
      weightIncrement: s.weightIncrement,
      startingWeight: s.startingWeight,
      deloadAfterStalls: s.deloadAfterStalls,
      deloadPercent: s.deloadPercent,
      warmupScheme: s.warmupScheme,
      warmupSets: s.warmupSets,
      notes: s.notes,
    });
  }
  return templateId;
}

// --- Builder: exercise slots ----------------------------------------------

export interface SlotDefaults {
  sets: number;
  floorReps: number;
  maxReps: number;
  restSeconds: number;
  weightIncrement: number;
  startingWeight: number | null;
}

export async function createSlot(
  templateId: string,
  exerciseId: string,
  defaults?: Partial<SlotDefaults>,
): Promise<string> {
  const siblings = await getSlotsForTemplate(templateId);
  const orderIndex = siblings.reduce((max, s) => Math.max(max, s.orderIndex + 1), 0);
  const id = newId();
  await db.insert(exerciseSlots).values({
    id,
    templateId,
    exerciseId,
    orderIndex,
    sets: defaults?.sets ?? 3,
    floorReps: defaults?.floorReps ?? 8,
    maxReps: defaults?.maxReps ?? 12,
    restSeconds: defaults?.restSeconds ?? 120,
    weightIncrement: defaults?.weightIncrement ?? 2.5,
    startingWeight: defaults?.startingWeight ?? null,
  });
  return id;
}

export async function getSlot(id: string): Promise<ExerciseSlot | undefined> {
  const rows = await db.select().from(exerciseSlots).where(eq(exerciseSlots.id, id)).limit(1);
  return rows[0];
}

export async function getSlotWithExercise(id: string): Promise<SlotWithExercise | undefined> {
  const rows = await db
    .select({ slot: exerciseSlots, exerciseName: exercises.name, exrxUrl: exercises.exrxUrl })
    .from(exerciseSlots)
    .innerJoin(exercises, eq(exerciseSlots.exerciseId, exercises.id))
    .where(eq(exerciseSlots.id, id))
    .limit(1);
  const r = rows[0];
  return r ? { ...r.slot, exerciseName: r.exerciseName, exrxUrl: r.exrxUrl } : undefined;
}

export type SlotPatch = Partial<{
  sets: number;
  floorReps: number;
  maxReps: number;
  restSeconds: number;
  weightIncrement: number;
  startingWeight: number | null;
  deloadAfterStalls: number;
  deloadPercent: number;
  warmupScheme: WarmupScheme;
  notes: string | null;
}>;

export async function updateSlot(id: string, patch: SlotPatch): Promise<void> {
  await db.update(exerciseSlots).set(patch).where(eq(exerciseSlots.id, id));
}

export async function deleteSlot(id: string): Promise<void> {
  await db.delete(exerciseSlots).where(eq(exerciseSlots.id, id));
}

export async function moveSlot(id: string, direction: -1 | 1): Promise<void> {
  const slot = await getSlot(id);
  if (!slot) return;
  const siblings = await getSlotsForTemplate(slot.templateId);
  await swapOrder(siblings, id, direction, (rowId, orderIndex) =>
    db.update(exerciseSlots).set({ orderIndex }).where(eq(exerciseSlots.id, rowId)),
  );
}

// --- Builder: exercises (minimal picker source) ---------------------------

/** Visible exercises for the bank/picker (excludes soft-deleted). */
export async function listExercises(): Promise<Exercise[]> {
  return db
    .select()
    .from(exercises)
    .where(eq(exercises.hidden, false))
    .orderBy(asc(exercises.category), asc(exercises.name));
}

export async function createExercise(input: {
  name: string;
  category?: string | null;
  equipmentType?: EquipmentType | null;
  exrxUrl?: string | null;
}): Promise<string> {
  const id = newId();
  await db.insert(exercises).values({
    id,
    name: input.name,
    category: input.category ?? null,
    equipmentType: input.equipmentType ?? null,
    exrxUrl: input.exrxUrl ?? null,
    isCustom: true,
    createdAt: new Date(),
  });
  return id;
}

/** How many exercise slots currently reference this exercise (blocks deletion). */
export async function countSlotsUsingExercise(exerciseId: string): Promise<number> {
  const rows = await db
    .select({ id: exerciseSlots.id })
    .from(exerciseSlots)
    .where(eq(exerciseSlots.exerciseId, exerciseId));
  return rows.length;
}

/** How many logged sets reference this exercise (i.e. it has history to preserve). */
export async function countLogsUsingExercise(exerciseId: string): Promise<number> {
  const rows = await db
    .select({ id: setLogs.id })
    .from(setLogs)
    .where(eq(setLogs.exerciseId, exerciseId));
  return rows.length;
}

/** Soft-delete: hide from bank/picker but keep the row so history/graphs keep the name. */
export async function hideExercise(id: string): Promise<void> {
  await db.update(exercises).set({ hidden: true }).where(eq(exercises.id, id));
}

/** Delete an exercise with no history. Throws if a slot still references it (FK restrict). */
export async function deleteExercise(id: string): Promise<void> {
  await db.delete(exercises).where(eq(exercises.id, id));
}

/** Hard-delete: remove the exercise's logged sets, then the exercise itself. */
export async function deleteExerciseAndHistory(id: string): Promise<void> {
  await db.delete(setLogs).where(eq(setLogs.exerciseId, id));
  await db.delete(exercises).where(eq(exercises.id, id));
}

// --- Graphs ----------------------------------------------------------------

/** Exercises that have at least one logged set in a completed session. */
export async function listExercisesWithHistory(): Promise<Exercise[]> {
  const rows = await db
    .selectDistinct({ exerciseId: setLogs.exerciseId })
    .from(setLogs)
    .innerJoin(workoutSessions, eq(setLogs.sessionId, workoutSessions.id))
    .where(and(eq(workoutSessions.status, 'completed'), eq(setLogs.isWarmup, false)));

  const ids = new Set(rows.map((r) => r.exerciseId).filter((x): x is string => x != null));
  if (ids.size === 0) return [];
  // Include hidden (soft-deleted) exercises here — their past graphs should still show.
  const all = await db
    .select()
    .from(exercises)
    .orderBy(asc(exercises.category), asc(exercises.name));
  return all.filter((e) => ids.has(e.id));
}

// --- History ---------------------------------------------------------------

export interface SessionSummary {
  id: string;
  startedAt: number;
  completedAt: number | null;
  templateName: string | null;
  durationSec: number | null;
  setCount: number;
}

/** Completed sessions, newest first, with template name, duration and set count. */
export async function listCompletedSessions(limit?: number): Promise<SessionSummary[]> {
  const base = db
    .select({
      id: workoutSessions.id,
      startedAt: workoutSessions.startedAt,
      completedAt: workoutSessions.completedAt,
      templateName: templates.name,
    })
    .from(workoutSessions)
    .leftJoin(templates, eq(workoutSessions.templateId, templates.id))
    .where(eq(workoutSessions.status, 'completed'))
    .orderBy(desc(workoutSessions.completedAt));
  const rows = await (limit != null ? base.limit(limit) : base);

  const counts = await db
    .select({ sessionId: setLogs.sessionId, c: count() })
    .from(setLogs)
    .groupBy(setLogs.sessionId);
  const countMap = new Map(counts.map((r) => [r.sessionId, r.c]));

  return rows.map((r) => {
    const started = (r.startedAt as Date).getTime();
    const completed = r.completedAt ? (r.completedAt as Date).getTime() : null;
    return {
      id: r.id,
      startedAt: started,
      completedAt: completed,
      templateName: r.templateName,
      durationSec: completed ? Math.round((completed - started) / 1000) : null,
      setCount: countMap.get(r.id) ?? 0,
    };
  });
}

export interface SessionExerciseDetail {
  exerciseName: string;
  sets: { weight: number; reps: number; isWarmup: boolean }[];
}

/** A completed session's logged sets, grouped by exercise in performed order. */
export async function getSessionDetail(sessionId: string): Promise<SessionExerciseDetail[]> {
  const rows = await db
    .select({
      exerciseId: setLogs.exerciseId,
      exerciseName: exercises.name,
      weight: setLogs.weight,
      reps: setLogs.reps,
      isWarmup: setLogs.isWarmup,
    })
    .from(setLogs)
    .leftJoin(exercises, eq(setLogs.exerciseId, exercises.id))
    .where(eq(setLogs.sessionId, sessionId))
    .orderBy(asc(setLogs.completedAt));

  const groups: SessionExerciseDetail[] = [];
  const byId = new Map<string, SessionExerciseDetail>();
  for (const r of rows) {
    const key = r.exerciseId ?? 'unknown';
    let g = byId.get(key);
    if (!g) {
      g = { exerciseName: r.exerciseName ?? 'Deleted exercise', sets: [] };
      byId.set(key, g);
      groups.push(g);
    }
    g.sets.push({ weight: r.weight, reps: r.reps, isWarmup: r.isWarmup });
  }
  return groups;
}

// --- Settings & data management -------------------------------------------

export async function getUnits(): Promise<WeightUnit> {
  return (await getSettings())?.units ?? 'kg';
}

export async function setUnits(units: WeightUnit): Promise<void> {
  await db
    .insert(settings)
    .values({ id: 1, units })
    .onConflictDoUpdate({ target: settings.id, set: { units } });
}

/** Delete all sessions + set logs (keeps programs, templates, slots, exercises). */
export async function resetWorkoutHistory(): Promise<void> {
  await db.delete(setLogs);
  await db.delete(workoutSessions);
}

/** Wipe everything and re-seed the starter program + exercise bank. Keeps unit pref. */
export async function resetAllData(): Promise<void> {
  await db.delete(setLogs);
  await db.delete(workoutSessions);
  await db.delete(exerciseSlots);
  await db.delete(templates);
  await db.delete(programs);
  await db.delete(exercises);
  await db.update(settings).set({ activeProgramId: null });
  await seedIfEmpty();
  await seedExerciseBank();
}

/** Programs that have at least one completed session with logged sets. */
export async function listProgramsWithHistory(): Promise<Program[]> {
  const rows = await db
    .selectDistinct({ programId: workoutSessions.programId })
    .from(workoutSessions)
    .innerJoin(setLogs, eq(setLogs.sessionId, workoutSessions.id))
    .where(and(eq(workoutSessions.status, 'completed'), eq(setLogs.isWarmup, false)));

  const ids = new Set(rows.map((r) => r.programId).filter((x): x is string => x != null));
  if (ids.size === 0) return [];
  const all = await db.select().from(programs).orderBy(asc(programs.createdAt));
  return all.filter((p) => ids.has(p.id));
}

/** Per-session aggregated metric points for a whole program, oldest -> newest. */
export async function getProgramSeries(programId: string): Promise<ProgramPoint[]> {
  const rows = await db
    .select({
      sessionId: setLogs.sessionId,
      completedAt: workoutSessions.completedAt,
      startedAt: workoutSessions.startedAt,
      weight: setLogs.weight,
      reps: setLogs.reps,
      isWarmup: setLogs.isWarmup,
    })
    .from(setLogs)
    .innerJoin(workoutSessions, eq(setLogs.sessionId, workoutSessions.id))
    .where(and(eq(workoutSessions.programId, programId), eq(workoutSessions.status, 'completed')));

  const mapped: ExerciseSetRow[] = rows.map((r) => ({
    sessionId: r.sessionId,
    sessionDate: ((r.completedAt ?? r.startedAt) as Date).getTime(),
    weight: r.weight,
    reps: r.reps,
    isWarmup: r.isWarmup,
  }));
  return buildProgramSeries(mapped);
}

/** Per-session metric points for one exercise, oldest -> newest. */
export async function getExerciseSeries(exerciseId: string): Promise<SeriesPoint[]> {
  const rows = await db
    .select({
      sessionId: setLogs.sessionId,
      completedAt: workoutSessions.completedAt,
      startedAt: workoutSessions.startedAt,
      weight: setLogs.weight,
      reps: setLogs.reps,
      isWarmup: setLogs.isWarmup,
    })
    .from(setLogs)
    .innerJoin(workoutSessions, eq(setLogs.sessionId, workoutSessions.id))
    .where(and(eq(setLogs.exerciseId, exerciseId), eq(workoutSessions.status, 'completed')));

  const mapped: ExerciseSetRow[] = rows.map((r) => ({
    sessionId: r.sessionId,
    sessionDate: ((r.completedAt ?? r.startedAt) as Date).getTime(),
    weight: r.weight,
    reps: r.reps,
    isWarmup: r.isWarmup,
  }));
  return buildExerciseSeries(mapped);
}

// --- shared reorder helper -------------------------------------------------

/** Swap the orderIndex of the row `id` with its neighbor in `direction`. */
async function swapOrder<T extends { id: string; orderIndex: number }>(
  ordered: T[],
  id: string,
  direction: -1 | 1,
  persist: (rowId: string, orderIndex: number) => Promise<unknown>,
): Promise<void> {
  const idx = ordered.findIndex((r) => r.id === id);
  const swapIdx = idx + direction;
  if (idx === -1 || swapIdx < 0 || swapIdx >= ordered.length) return;
  const a = ordered[idx];
  const b = ordered[swapIdx];
  await persist(a.id, b.orderIndex);
  await persist(b.id, a.orderIndex);
}
