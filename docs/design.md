# Progressive Overload — Design Document

> Status: **design draft** (pre-implementation). This is the reference we build against.
> Last updated: 2026-07-02.

## 1. Purpose

An Android app for strength training focused on **progressive overload**, inspired by
MuscleHack (THT Workout Tracker) but with the features and modern design it lacks. It is
offline-first, personal-use, and prescriptive: given your history it tells you what weight
and reps to aim for each session, and tracks your progress in graphs.

### Core training philosophy — double progression

You pick a weight where you can *barely* hit the top of a rep range, back it off, and then
climb: add reps set-by-set across sessions until every set hits the top of the range, then
add weight and drop back to the bottom of the range. This is a **double progression** (reps
first, then weight).

Concrete example (3 sets, floor 8 → we actually model floor/max per slot):
```
8-8-8 → 8-8-9 → 8-9-9 → 9-9-9 → 9-9-10 → 9-10-10 → 10-10-10
      → [+weight] → 6-6-6 → 6-6-7 → ... → climb again
```

## 2. Platform & tech stack

Android-only for now. Chosen for a JS/TS-fluent developer who wants to genuinely understand
the code, and for the timer/notification reliability that matters most.

| Concern            | Choice                                                        |
| ------------------ | ------------------------------------------------------------- |
| Framework          | React Native + Expo (managed workflow)                        |
| Language           | TypeScript                                                    |
| Local DB           | SQLite via `expo-sqlite`, Drizzle ORM for typed queries       |
| Timer / alerts     | `expo-notifications` (scheduled local notifications)          |
| Charts             | `victory-native` or `react-native-gifted-charts`              |
| Backup             | JSON export/import via `expo-file-system` + `expo-sharing`    |

**Timer design principle (applies regardless of stack):** never rely on a continuously
running background process. On set completion, store `restStartedAt` + `restDuration` and
immediately schedule a local notification for their sum. The OS owns the alarm, so it fires
even if the app is killed. The countdown UI is recomputed from the wall clock on resume:
`remaining = restDuration − (now − restStartedAt)`. Two concurrent timers = two scheduled
notifications = a superset (see §6).

## 3. Data model

Two axes, deliberately separated:
- **Config axis** (Program → Template → ExerciseSlot): the *plan*. Editable anytime.
- **History axis** (WorkoutSession → SetLog): immutable *facts* — what you actually lifted.

Editing a slot's config never rewrites history, which keeps graphs and progression honest.

```
Program ──< Template ──< ExerciseSlot >── Exercise (bank)
                                │
WorkoutSession ──< SetLog >─────┘
```

### Tables

```ts
Program {
  id
  name
  description?
  createdAt
  archivedAt?          // soft-delete; keep old programs without losing history
}

Template {             // a "Day", e.g. "Push A" or "Abs — every session"
  id
  programId → Program
  name
  orderIndex           // position in the rotation sequence
  goalWeekday?         // 0–6, a soft nudge, not a hard gate
  alwaysInclude        // bool: auto-appended to every session ("done every time" set)
  notes?
}

Exercise {             // bank entry (curated from exrx taxonomy + custom)
  id
  name
  category             // muscle group, e.g. "Legs (quads)"
  exrxUrl?             // deep-link for instructions, like MuscleHack
  equipmentType?       // barbell | dumbbell | machine | bodyweight | cable
  isCustom             // user-added vs bundled
  createdAt
}

ExerciseSlot {         // an Exercise placed in a Template, with its config
  id
  templateId → Template
  exerciseId → Exercise
  orderIndex
  sets                 // target set count (3, or 2 for "16×2" leg raises)
  floorReps            // bottom of range / reset target after a weight jump (e.g. 6 or 8)
  maxReps              // top of range; all-sets-at-max triggers weight increase (e.g. 10/12)
  restSeconds
  weightIncrement      // e.g. 2.5 or 5 — configurable per slot
  startingWeight?      // seed for the very first session ("barely max reps, minus a bit")
  progressionPolicy    // enum, default 'lowest-set-rightmost'
  deloadAfterStalls    // default 3
  deloadPercent        // default 10
  warmupScheme         // 'none' (default) | 'ramp' | 'custom'
  warmupSets?          // for 'custom': explicit [{pct|weight, reps}]
  notes?
}

WorkoutSession {       // one instance of performing a Template
  id
  programId → Program
  templateId → Template
  startedAt
  completedAt?
  status               // active | completed | abandoned
}

SetLog {               // an actual performed set — an immutable fact
  id
  sessionId → WorkoutSession
  exerciseSlotId → ExerciseSlot   // for progression + grouping
  exerciseId → Exercise           // denormalized snapshot (survives slot deletion)
  setIndex             // 1..N
  weight               // actual
  reps                 // actual
  isWarmup             // bool — excluded from progression & graphs
  restStartedAt?       // timestamp the rest timer began
  restDuration?        // planned rest for this set
  supersetGroupId?     // nullable; set at runtime when concurrent timers detected
  completedAt
}

Settings {             // global singleton
  units                // 'kg' | 'lb'
  // ...future global prefs
  schemaVersion        // for JSON export/import migration
}
```

Design notes:
- **`floorReps` / `maxReps` instead of a generic rep range.** The user's scheme (climb 8→10,
  jump, land at 6) and MuscleHack's (8→12, land at 8) are the same shape: climb from a floor
  to a max, jump weight, reset near the floor. "Reduce by 2" is just guidance for picking
  `startingWeight`.
- **`supersetGroupId` on SetLog, not on the template.** Supersets are detected dynamically at
  runtime and annotated on history — zero template complexity.
- **`alwaysInclude` on Template** handles "one set of exercises done every session."
- **Stall count is derived** from SetLog history, not stored.

## 4. Progression state machine

Key property: **suggestions derive from what you *actually did* last time, never from what was
previously suggested.** Underperform and the next suggestion simply climbs from your real
result — self-correcting, no special "failure" branch.

### How you log a failure

Nothing special — you type the reps you actually got. Suggested 9-9-10 but only hit 9-9-8?
Log `9, 9, 8`. Next session climbs from there. Repeated failure feeds the stall counter,
which triggers a deload.

- **Stall** = a completed session at the current weight whose total reps didn't beat the
  previous session at that same weight.
- Count *consecutive* trailing stalls. At `deloadAfterStalls` (default 3): deload to
  `W × (1 − deloadPercent)` rounded to the increment, then climb back.

### Decision flow

```
Read completed sessions for this slot since the last weight change
   │
   ├─ no history ............................ FIRST SESSION (startingWeight, all floorReps)
   ├─ last session all sets ≥ maxReps ....... WEIGHT INCREASE (W+inc, reset to floor)
   ├─ trailing stalls ≥ deloadAfterStalls ... DELOAD (W×(1−deloadPct), reset to floor)
   └─ otherwise ............................. REP PROGRESSION (bump lowest set +1)
```

### Rep progression rule

Bump the **lowest-rep set by 1, breaking ties by rightmost**. This exactly reproduces the
target ladder.

```ts
function suggestSession(slot, lastSets) {
  if (!lastSets) {
    return { weight: slot.startingWeight,
             targets: fill(slot.sets, slot.floorReps),
             reason: 'first-session' };
  }

  const { weight: W, reps } = lastSets;   // reps: number[] length = slot.sets

  if (reps.every(r => r >= slot.maxReps)) {
    return { weight: W + slot.weightIncrement,
             targets: fill(slot.sets, slot.floorReps),
             reason: 'weight-increase' };
  }

  const stalls = countTrailingStalls(slot, W);
  if (stalls >= slot.deloadAfterStalls) {
    const deloaded = roundToIncrement(W * (1 - slot.deloadPercent / 100), slot.weightIncrement);
    return { weight: deloaded,
             targets: fill(slot.sets, slot.floorReps),
             reason: 'deload' };
  }

  const targets = [...reps];
  const min = Math.min(...targets);
  const idx = targets.lastIndexOf(min);          // rightmost occurrence of the min
  targets[idx] = Math.min(min + 1, slot.maxReps);
  return { weight: W, targets, reason: 'rep-progression' };
}
```

### Worked example (3 sets, maxReps 10)

| Session | Last actual | Suggested next | Why |
| ------- | ----------- | -------------- | --- |
| 1 | 8-8-8   | 8-8-**9**       | min=8, rightmost → set 3 |
| 2 | 8-8-9   | 8-**9**-9       | min=8, rightmost → set 2 |
| 3 | 8-9-9   | **9**-9-9       | min=8 → set 1 |
| 4 | 9-9-9   | 9-9-**10**      | min=9, rightmost → set 3 |
| 5 | 9-9-10  | 9-**10**-10     | min=9, rightmost → set 2 |
| 6 | 9-10-10 | **10**-10-10    | min=9 → set 1 |
| 7 | 10-10-10| **+increment**, floor-floor-floor | all at max → weight up |

## 5. Warmups

Warmups are computed **relative to today's working weight**, not stored as a separate routine
(which would go stale as working weight changes).

- `warmupScheme` per slot: `none` (default) | `ramp` | `custom`.
- `ramp` default: **40% × 5, 60% × 3, 80% × 2** of working weight, rounded to increment.
- Suggest enabling `ramp` for barbell/compound slots; off for isolation/machine.
- Warmup sets log with `isWarmup = true` and are excluded from progression and graphs.

## 6. Active workout mode

- Exercises grouped by set, collapsible/expandable cards (cleaner than MuscleHack's flat list).
- One "active" card highlighted; shows previous weight/reps, suggested new weight/reps as
  editable inputs, target rep range, and rest.
- **Rest timer:** per-set duration from the slot config, adjustable in the moment. Starts on
  set completion. Alerts via scheduled local notification (sound/vibration) even if
  backgrounded or screen-locked.
- **Supersets (dynamic):** if the user starts a second exercise's timer while one is running,
  the app tracks both concurrently and groups them into a session-level superset
  (`supersetGroupId`). No pre-pairing in the template.

## 7. Scheduling

- **Rotation-driven, calendar-nudged.** "Next workout" = the Template after the most recently
  completed one by `orderIndex` (wrapping). Purely a query over session history.
- `goalWeekday` colors the suggestion ("you usually do this Friday") but never blocks — days
  can slip forward/backward freely (the fix for MuscleHack's rigid weekly schedule).
- `alwaysInclude` templates are appended to every session.

## 8. Exercise bank

- Curated from **exrx.net** taxonomy: exercise names + muscle-group categorization only. Do
  **not** scrape their full content; deep-link (`exrxUrl`) to their page for instructions,
  like MuscleHack.
- **Custom exercises** fully supported (`isCustom`).
- Future: muscle-overlap warning (flag e.g. legs scheduled several days in a row) — depends on
  categorization data being in place. Deferred (§11).

## 9. Graphs

- Per-exercise **weight over time**.
- **Volume** trend (sets × reps × weight).
- **Rep progression** view (the ladder).
- Possible later: estimated 1RM trend.
- All graphs exclude warmup sets.

## 10. Backup / sync

- **JSON export/import**, no account or backend. Serialize tables → JSON file, share via
  Android share sheet / save to Drive; import reverses it.
- Export carries `schemaVersion` so import can migrate older backups gracefully.

## 11. Deferred / future

- Muscle-overlap warning (needs exrx categorization first).
- Estimated 1RM trends.
- iOS port (Expo keeps this option open, but native has a slight edge for background reliability).

## 12. Open questions

_(none blocking — all core decisions resolved as of this draft)_
