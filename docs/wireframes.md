# Progressive Overload — Screen Wireframes

> Status: **design draft**. ASCII mockups to shape UX and the DB queries each screen needs,
> before any implementation. Companion to `design.md`.
> Last updated: 2026-07-02.

Screen inventory:
1. Home / "Next Up"
2. Active Workout (the core screen) — incl. rest timer & superset states
3. Program list & Program builder
4. Template builder
5. Exercise Slot config (the sets/reps/rest/warmup form)
6. Exercise Bank
7. Graphs / Progress
8. Settings
9. History (sub-screen, not a tab)

Bottom nav (persistent, **4 tabs**):
`[ Home ]  [ Programs ]  [ Graphs ]  [ Bank ]`

**History** is not a tab (it clutters). Full session history is a sub-screen reached from
Home's "Recent" list ("See all →"); per-exercise history also lives inside Graphs (§7).

---

## 1. Home / "Next Up"

Rotation-driven suggestion with a soft weekday nudge. One tap to start.

```
┌─────────────────────────────────────┐
│  Progressive Overload            ⚙   │
├─────────────────────────────────────┤
│                                     │
│  ACTIVE PROGRAM                     │
│  PPL 6-day split              ▾     │
│                                     │
│  ┌─────────────────────────────┐   │
│  │  NEXT UP                    │   │
│  │                             │   │
│  │  Push A                     │   │
│  │  usually Fri · last done    │   │
│  │  6 days ago                 │   │
│  │                             │   │
│  │  6 exercises · ~48 min      │   │
│  │  + Abs (every session)      │   │
│  │                             │   │
│  │  ┌───────────────────────┐  │   │
│  │  │   ▶  START WORKOUT     │  │   │
│  │  └───────────────────────┘  │   │
│  │        Pick a different day │   │
│  └─────────────────────────────┘   │
│                                     │
│  RECENT                    See all →│   ← opens History sub-screen
│  Pull A     Mon · 10-10-10 hit ×3  │
│  Legs       Sat · deload on Squats │
│                                     │
├─────────────────────────────────────┤
│  Home    Programs    Graphs    Bank │
└─────────────────────────────────────┘
```

Queries: active program; next template = one after most-recently-completed by `orderIndex`
(wrapping); `alwaysInclude` templates; last-done date per template.

---

## 2. Active Workout — core screen

Exercises grouped into collapsible cards. Active card expanded; completed sets checked;
suggested weight/reps pre-filled and editable. A rest timer docks at the bottom on set
completion.

### 2a. Mid-workout, one exercise active

```
┌─────────────────────────────────────┐
│  ‹  Push A            •  00:14:22    │   ← session elapsed
├─────────────────────────────────────┤
│                                     │
│  ✓ 1. Barbell Bench Press      ▸    │   ← collapsed, done
│     100kg  10-10-9                  │
│                                     │
│  ┌── 2. Incline DB Press ───── ▾ ─┐ │   ← ACTIVE (expanded, highlighted)
│  │  Prev: 32kg  9-9-8              │ │
│  │  Target: 8–10 reps · rest 120s │ │
│  │                                 │ │
│  │  Set  Prev   Weight   Reps      │ │
│  │  ─────────────────────────────  │ │
│  │  1  ✓ 9     [ 32 ]  [ 9 ]  ✓    │ │   ← logged
│  │  2    9     [ 32 ]  [ 9 ]  ○    │ │   ← ACTIVE row (suggested 9)
│  │  3    8     [ 32 ]  [ 9 ]  ○    │ │   ← suggestion bumped set 3 → 9
│  │                                 │ │
│  │  ⓘ exrx      + warmup     ⋯    │ │
│  └─────────────────────────────────┘ │
│                                     │
│    3. Cable Fly                ▸    │
│    4. Overhead Press           ▸    │
│    ─── Abs (every session) ───      │
│    5. Hanging Leg Raise        ▸    │
│                                     │
│  ┌───────────────────────────────┐  │
│  │  ⏱  REST  01:47   Incline DB  │  │   ← docked timer (see 2b)
│  │      −15s   ‖ pause   skip ▸   │  │
│  └───────────────────────────────┘  │
├─────────────────────────────────────┤
│         FINISH WORKOUT              │
└─────────────────────────────────────┘
```

Tapping `✓` on a set logs it (writes a SetLog), starts that slot's rest timer, and advances
the active row. `ⓘ exrx` opens the exercise's exrx page. `+ warmup` inserts computed ramp sets
above set 1.

### 2b. Superset — two timers running (dynamic detection)

User started a set on exercise 5 while exercise 2's timer was still running → the app groups
them and shows both. No pre-pairing.

```
│  ┌───────────────────────────────┐  │
│  │  SUPERSET (auto)              │  │
│  │  ⏱ 01:12  Incline DB Press    │  │
│  │  ⏱ 00:48  Hanging Leg Raise   │  │
│  │      tap a timer to adjust     │  │
│  └───────────────────────────────┘  │
```

Both rest countdowns are independent scheduled notifications. The pairing is written to the
involved SetLogs' `supersetGroupId` for this session only.

### 2c. Weight-change / deload banners

When the engine changes weight, the active card shows why:

```
│  ┌── 1. Barbell Squats ──────── ▾ ─┐ │
│  │  ⬆ WEIGHT UP  100 → 105kg       │ │   (hit 10-10-10 last time)
│  │  Target: reset to 6 reps        │ │
│  │  ...                            │ │
```
```
│  │  ⬇ DELOAD  100 → 90kg           │ │   (3rd stall — back off & climb)
│  │  Target: reset to 6 reps        │ │
```

---

## 3. Program list & Program builder

```
 PROGRAM LIST                          PROGRAM BUILDER
┌───────────────────────┐            ┌───────────────────────┐
│ Programs          +   │            │ ‹ PPL 6-day split   ✓ │
├───────────────────────┤            ├───────────────────────┤
│ ● PPL 6-day split     │            │ Name [PPL 6-day split]│
│   active · 6 days     │            │ Desc [.............]  │
│                       │            │                       │
│ ○ Upper/Lower         │            │ TEMPLATES (drag ⋮⋮)   │
│   4 days              │            │  ⋮⋮ 1 Push A     Fri ›│
│                       │            │  ⋮⋮ 2 Pull A     Sat ›│
│ ○ Old 5x5  (archived) │            │  ⋮⋮ 3 Legs       Sun ›│
│                       │            │  ⋮⋮ 4 Push B     Tue ›│
│                       │            │  ★ Abs  every session›│  ← alwaysInclude
│                       │            │                       │
│                       │            │  + Add template       │
│                       │            │  ─────────────────    │
│                       │            │  Set active   Archive │
└───────────────────────┘            └───────────────────────┘
```

Drag reorders `orderIndex` (the rotation). Weekday shown per template as a soft nudge.

---

## 4. Template builder

```
┌───────────────────────────────────┐
│ ‹ Push A                       ✓  │
├───────────────────────────────────┤
│ Name    [ Push A ]                │
│ Goal day[ Friday ▾ ]  (nudge only)│
│ ☐ Include in every session        │
│                                   │
│ EXERCISES (drag ⋮⋮)               │
│  ⋮⋮ 1 Barbell Bench   3×8-10  › │
│  ⋮⋮ 2 Incline DB Press 3×8-10 › │
│  ⋮⋮ 3 Cable Fly        3×10-12 ›│
│  ⋮⋮ 4 Overhead Press   3×6-8   ›│
│                                   │
│  + Add exercise  (→ Exercise Bank)│
└───────────────────────────────────┘
```

Each row summarizes the slot (`sets × floor-max`). Tap → Exercise Slot config (§5).

---

## 5. Exercise Slot config

The per-slot form where "16×2 leg raises" or "3×8-10 bench" is defined.

```
┌───────────────────────────────────┐
│ ‹ Slot: Incline DB Press       ✓  │
├───────────────────────────────────┤
│ Sets            [ 3 ]             │
│                                   │
│ REP RANGE                         │
│  Floor (reset)  [ 8 ]            │
│  Max (weight-up)[ 10 ]           │
│  ⓘ hit max on all sets → weight up│
│                                   │
│ Rest per set    [ 120 ] sec      │
│ Weight increment[ 2.5 ] kg       │
│ Starting weight [ 32 ] kg (1st)  │
│                                   │
│ WARMUP                            │
│  ( ) None                        │
│  (•) Ramp  40%×5 60%×3 80%×2     │
│  ( ) Custom                      │
│                                   │
│ DELOAD                            │
│  after [ 3 ] stalls · −[ 10 ]%   │
│                                   │
│ Notes [ .................. ]     │
│                                   │
│  Remove exercise from template    │
└───────────────────────────────────┘
```

Defaults come from `design.md` §3. Advanced (deload/warmup) can live behind a "More options"
collapse to keep the common case short.

---

## 6. Exercise Bank

Mirrors MuscleHack's grouped-by-muscle browser; adds custom exercises.

```
┌───────────────────────────────────┐
│  Exercise Bank                 ⓘ  │
├───────────────────────────────────┤
│  🔍 [ search........... ]         │
│                                   │
│  ⌄ Legs (overall)                 │
│     Barbell Squats            ⋯  │
│     Leg Press                 ⋯  │
│     Barbell Lunges            ⋯  │
│  ⌄ Legs (hams)                    │
│     Stiff-Legged Deadlifts    ⋯  │
│     Leg Curls                 ⋯  │
│  ⌄ Chest                          │
│     Barbell Bench Press       ⋯  │
│     ...                          │
│                                   │
│  ─────────────────────────────    │
│  + Add custom exercise            │
├───────────────────────────────────┤
│  Home   Programs   Graphs   Bank  │
└───────────────────────────────────┘
```

`⋯` → open exrx page / add to current template / edit (custom only). When reached via
"Add exercise" from a template, tapping a row creates a slot and jumps to §5.

---

## 7. Graphs / Progress

Pick an exercise, switch metric. All exclude warmup sets.

```
┌───────────────────────────────────┐
│  Graphs                           │
├───────────────────────────────────┤
│  Exercise [ Barbell Squats  ▾ ]   │
│                                   │
│  [ Weight ] [ Volume ] [ Reps ]   │  ← metric tabs
│                                   │
│  kg                               │
│ 110┤                        ●     │
│ 105┤                 ●───●        │
│ 100┤          ●───●         (deload│
│  95┤   ●───●            ●    dip)  │
│  90┤ ●                            │
│    └────────────────────────────  │
│      wk1   wk3   wk5   wk7         │
│                                   │
│  ▸ Weight: 90 → 108kg (+20%) 10wk │
│  ▸ Est. 1RM trend  (coming later) │
│                                   │
│  RECENT SESSIONS                  │
│  Sat  108kg  6-6-6  ⬆ weight up   │
│  Wed  105kg  10-10-10             │
│  Sun   90kg  6-6-7  ⬇ deload      │
└───────────────────────────────────┘
```

- **Weight**: top working weight over time.
- **Volume**: Σ(sets × reps × weight) per session.
- **Reps**: the ladder (e.g. total reps at current weight climbing toward max×sets).

---

## 8. Settings

```
┌───────────────────────────────────┐
│ ‹ Settings                        │
├───────────────────────────────────┤
│ Units          ( kg )  ( lb )     │
│ Default rest   [ 120 ] sec        │
│ Timer sound    [ Chime      ▾ ]   │
│ Vibrate on rest end     [ ✔ ]     │
│                                   │
│ DATA                              │
│  Export backup (JSON)        ›    │
│  Import backup               ›    │
│                                   │
│ ABOUT                             │
│  Version 0.1.0                    │
└───────────────────────────────────┘
```

Note: `units` is fixed at data-entry time and does not convert existing logged weights
(see design.md §12 caveat).

---

## 9. History (sub-screen)

Reached from Home's "Recent → See all". Chronological list of completed sessions; tap a
session to expand its logged sets. Not a bottom-tab.

```
┌───────────────────────────────────┐
│ ‹ History                    🔍 ⌕ │
├───────────────────────────────────┤
│  JULY 2026                        │
│  ⌄ Sat 2  Push A        48 min    │
│     Bench     100kg  10-10-9      │
│     Incline    32kg  9-9-9        │
│     ...                          │
│    Mon 27 Pull A        41 min  › │
│    Sat 25 Legs   ⬇deload 52 min › │
│                                   │
│  JUNE 2026                        │
│    Thu 23 Push B        45 min  › │
│    ...                            │
└───────────────────────────────────┘
```

Query: sessions where `status = completed`, newest first, grouped by month; expand loads that
session's SetLogs.

---

## Interaction notes for implementation

- **Set completion** is the central event: writes a SetLog, schedules the rest notification,
  advances the active row, and re-runs `suggestSession` context for display.
- **Docked timer** is a single component that can show 1..N concurrent timers; ≥2 renders as
  the superset group (2b).
- **Suggestion banners** (weight-up / deload / rep-progression) come straight from the
  `reason` field returned by `suggestSession` (design.md §4).
- **Collapse/expand** state is per-session UI only — not persisted.
```
