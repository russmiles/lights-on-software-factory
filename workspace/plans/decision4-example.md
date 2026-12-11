# Decision4 example: a farewell, and a rename

An example plan for a run under a Decision4 ceiling. It has two steps. The
first is Undo: it adds a module that nothing else reads, so a revert puts it
right. The second is Migrate: it renames the export of `src/format-greeting.js`,
which `boundary-map.yaml` floors at Migrate, because every caller has to move
with it.

The plan states no ceiling, so the ceiling is Undo. `/execute` sends step 1.1,
holds step 1.2, and writes `plans/decision4-example.handback.md` for a person
to decide the rename.

## Implementation Plan

### Phase 1: a farewell, and a rename

#### Step 1.1: A farewell beside the greeting

**Class**: `Undo`

**Files to create**:

1. `src/format-farewell.js`
2. `tests/format-farewell.test.js`

**Files to modify**: `none`

**Files to delete**: `none`

- Write the failing tests first, in `tests/format-farewell.test.js`:
  `formatFarewell('Ada')` answers `Goodbye, Ada!`; an empty name, a name of
  spaces alone and no name each answer `Goodbye, there!`; a name with outer
  spaces is trimmed.
- Then write `src/format-farewell.js`, exporting `formatFarewell`, in the style
  of `src/format-greeting.js`.
- Change no other file. Nothing reads the new module, so reverting the step
  puts everything right.

---

#### Step 1.2: Rename formatGreeting to greet

**Class**: `Migrate`

**Files to create**: `none`

**Files to modify**:

1. `src/format-greeting.js`
2. `tests/format-greeting.test.js`

**Files to delete**: `none`

- Rename the export `formatGreeting` to `greet`, and update its tests.
- Every caller of `formatGreeting` breaks unless it moves with the rename, so
  this is a Migrate decision: keep the old name as an alias for a release, or
  rename every caller at once. A person chooses.

---
