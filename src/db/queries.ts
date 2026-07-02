/**
 * Data-access layer. Keeps SQL/Drizzle out of the screens and maps rows into the
 * shapes the domain layer wants (e.g. buildSlotHistory -> suggestSession).
 */
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './client';
import {
  exerciseSlots,
  exercises,
  programs,
  setLogs,
  templates,
  workoutSessions,
  type ExerciseSlot,
} from './schema';
import { newId } from './id';
import { buildSlotHistory, type SlotSetRow } from '../domain/history';
import type { SessionResult } from '../domain/progression';

export async function getActiveProgram() {
  const rows = await db.select().from(programs).orderBy(asc(programs.createdAt));
  // Prefer the first non-archived program; fall back to the first.
  return rows.find((p) => p.archivedAt == null) ?? rows[0];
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
