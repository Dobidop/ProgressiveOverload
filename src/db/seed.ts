/**
 * First-launch seed. Idempotent: does nothing if a program already exists.
 * Creates the global settings row and a small starter program so the app is
 * runnable out of the box.
 */
import { db } from './client';
import { newId } from './id';
import {
  exerciseSlots,
  exercises,
  programs,
  settings,
  templates,
} from './schema';
import { EXERCISE_BANK } from '../data/exerciseBank';

interface SeedExercise {
  name: string;
  category: string;
  exrxUrl?: string;
  startingWeight: number;
  floorReps: number;
  maxReps: number;
  sets: number;
  restSeconds: number;
  weightIncrement: number;
}

const STARTER: SeedExercise[] = [
  { name: 'Barbell Squats', category: 'Legs (overall)', startingWeight: 60, floorReps: 8, maxReps: 12, sets: 3, restSeconds: 180, weightIncrement: 5 },
  { name: 'Barbell Bench Press', category: 'Chest', startingWeight: 40, floorReps: 8, maxReps: 12, sets: 3, restSeconds: 150, weightIncrement: 2.5 },
  { name: 'Barbell Row', category: 'Back', startingWeight: 40, floorReps: 8, maxReps: 12, sets: 3, restSeconds: 120, weightIncrement: 2.5 },
];

export async function seedIfEmpty(): Promise<void> {
  const existing = await db.select({ id: programs.id }).from(programs).limit(1);
  if (existing.length > 0) return;

  // Global settings singleton.
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing();

  const now = new Date();
  const programId = newId();
  await db.insert(programs).values({
    id: programId,
    name: 'Starter Program',
    description: 'A simple full-body starting point.',
    createdAt: now,
  });

  const templateId = newId();
  await db.insert(templates).values({
    id: templateId,
    programId,
    name: 'Full Body A',
    orderIndex: 0,
    alwaysInclude: false,
  });

  let order = 0;
  for (const ex of STARTER) {
    const exerciseId = newId();
    await db.insert(exercises).values({
      id: exerciseId,
      name: ex.name,
      category: ex.category,
      exrxUrl: ex.exrxUrl,
      isCustom: false,
      createdAt: now,
    });
    await db.insert(exerciseSlots).values({
      id: newId(),
      templateId,
      exerciseId,
      orderIndex: order++,
      sets: ex.sets,
      floorReps: ex.floorReps,
      maxReps: ex.maxReps,
      restSeconds: ex.restSeconds,
      weightIncrement: ex.weightIncrement,
      startingWeight: ex.startingWeight,
    });
  }
}

/**
 * Insert bundled bank exercises that aren't already present (matched by name,
 * case-insensitively). Idempotent; runs on every boot so the bank grows as the
 * bundled list does, without duplicating the starter/custom exercises.
 */
export async function seedExerciseBank(): Promise<void> {
  const existing = await db.select({ name: exercises.name }).from(exercises);
  const have = new Set(existing.map((e) => e.name.toLowerCase()));
  const toInsert = EXERCISE_BANK.filter((e) => !have.has(e.name.toLowerCase()));
  if (toInsert.length === 0) return;

  const now = new Date();
  await db.insert(exercises).values(
    toInsert.map((e) => ({
      id: newId(),
      name: e.name,
      category: e.category,
      isCustom: false,
      createdAt: now,
    })),
  );
}
