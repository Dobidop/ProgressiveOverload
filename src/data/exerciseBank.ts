/**
 * Bundled exercise bank — curated names grouped by an exrx-style muscle taxonomy.
 * Seeded idempotently (by name) so the picker/bank are populated out of the box.
 *
 * We intentionally do NOT hardcode per-exercise exrx.net deep links (their file
 * paths aren't reliably predictable and would risk dead links). Instead the UI
 * opens a `site:exrx.net` search for the exercise name — see exrxSearchUrl().
 */
export interface BankExercise {
  name: string;
  category: string;
}

export function exrxSearchUrl(name: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(`site:exrx.net ${name}`)}`;
}

export const EXERCISE_BANK: BankExercise[] = [
  // Chest
  { name: 'Barbell Bench Press', category: 'Chest' },
  { name: 'Incline Barbell Bench Press', category: 'Chest' },
  { name: 'Decline Barbell Bench Press', category: 'Chest' },
  { name: 'Dumbbell Bench Press', category: 'Chest' },
  { name: 'Incline Dumbbell Bench Press', category: 'Chest' },
  { name: 'Decline Dumbbell Bench Press', category: 'Chest' },
  { name: 'Dumbbell Fly', category: 'Chest' },
  { name: 'Cable Crossover', category: 'Chest' },
  { name: 'Machine Chest Press', category: 'Chest' },
  { name: 'Pec Deck', category: 'Chest' },
  { name: 'Push-Up', category: 'Chest' },
  { name: 'Chest Dip', category: 'Chest' },

  // Back
  { name: 'Deadlift', category: 'Back' },
  { name: 'Barbell Row', category: 'Back' },
  { name: 'Pendlay Row', category: 'Back' },
  { name: 'Dumbbell Row', category: 'Back' },
  { name: 'Pull-Up', category: 'Back' },
  { name: 'Chin-Up', category: 'Back' },
  { name: 'Lat Pulldown', category: 'Back' },
  { name: 'Seated Cable Row', category: 'Back' },
  { name: 'T-Bar Row', category: 'Back' },
  { name: 'Straight-Arm Pulldown', category: 'Back' },
  { name: 'Back Extension', category: 'Back' },

  // Shoulders
  { name: 'Overhead Press', category: 'Shoulders' },
  { name: 'Seated Dumbbell Press', category: 'Shoulders' },
  { name: 'Arnold Press', category: 'Shoulders' },
  { name: 'Dumbbell Lateral Raise', category: 'Shoulders' },
  { name: 'Cable Lateral Raise', category: 'Shoulders' },
  { name: 'Rear Delt Fly', category: 'Shoulders' },
  { name: 'Face Pull', category: 'Shoulders' },
  { name: 'Barbell Shrug', category: 'Shoulders' },
  { name: 'Upright Row', category: 'Shoulders' },

  // Legs (overall)
  { name: 'Barbell Squats', category: 'Legs (overall)' },
  { name: 'Front Squat', category: 'Legs (overall)' },
  { name: 'Leg Press', category: 'Legs (overall)' },
  { name: 'Hack Squat', category: 'Legs (overall)' },
  { name: 'Barbell Lunges', category: 'Legs (overall)' },
  { name: 'Dumbbell Lunges', category: 'Legs (overall)' },
  { name: 'Bulgarian Split Squat', category: 'Legs (overall)' },
  { name: 'Goblet Squat', category: 'Legs (overall)' },

  // Legs (quads)
  { name: 'Leg Extension', category: 'Legs (quads)' },

  // Legs (hams)
  { name: 'Romanian Deadlift', category: 'Legs (hams)' },
  { name: 'Stiff-Legged Deadlift', category: 'Legs (hams)' },
  { name: 'Lying Leg Curl', category: 'Legs (hams)' },
  { name: 'Seated Leg Curl', category: 'Legs (hams)' },
  { name: 'Good Morning', category: 'Legs (hams)' },

  // Glutes
  { name: 'Hip Thrust', category: 'Glutes' },
  { name: 'Glute Bridge', category: 'Glutes' },
  { name: 'Cable Kickback', category: 'Glutes' },

  // Calves
  { name: 'Standing Calf Raise', category: 'Calves' },
  { name: 'Seated Calf Raise', category: 'Calves' },
  { name: 'Leg Press Calf Raise', category: 'Calves' },

  // Biceps
  { name: 'Barbell Curl', category: 'Biceps' },
  { name: 'Dumbbell Curl', category: 'Biceps' },
  { name: 'Hammer Curl', category: 'Biceps' },
  { name: 'Preacher Curl', category: 'Biceps' },
  { name: 'Incline Dumbbell Curl', category: 'Biceps' },
  { name: 'Cable Curl', category: 'Biceps' },

  // Triceps
  { name: 'Close-Grip Bench Press', category: 'Triceps' },
  { name: 'Triceps Pushdown', category: 'Triceps' },
  { name: 'Overhead Triceps Extension', category: 'Triceps' },
  { name: 'Skull Crusher', category: 'Triceps' },
  { name: 'Triceps Dip', category: 'Triceps' },

  // Forearms
  { name: 'Wrist Curl', category: 'Forearms' },
  { name: 'Reverse Wrist Curl', category: 'Forearms' },
  { name: 'Reverse Curl', category: 'Forearms' },

  // Abs
  { name: 'Hanging Leg Raise', category: 'Abs' },
  { name: 'Cable Crunch', category: 'Abs' },
  { name: 'Crunch', category: 'Abs' },
  { name: 'Plank', category: 'Abs' },
  { name: 'Ab Wheel Rollout', category: 'Abs' },
  { name: 'Russian Twist', category: 'Abs' },
];
