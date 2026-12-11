# Two groups: a shout and a whisper

An example plan with two groups, so a run has workers, a gate between the
groups, the barrier and the check. It runs the same way under Claude Code
(`/execute`) and under Copilot CLI (`generate-workflow.js --runner copilot`).

## Implementation Plan

### Phase 1: a shout

#### Step 1.1: A shouted greeting

**Class**: `Undo`

**Files to create**:

1. `src/format-shout.js`
2. `tests/format-shout.test.js`

**Files to modify**: `none`

**Files to delete**: `none`

- Write the failing tests first, in `tests/format-shout.test.js`:
  `formatShout('Ada')` answers `HELLO, ADA!`; an empty name, a name of spaces
  alone and no name each answer `HELLO, THERE!`.
- Then write `src/format-shout.js`, exporting `formatShout`, in the style of
  `src/format-greeting.js`. Change no other file.

---

### Phase 2: a whisper

#### Step 2.1: A whispered greeting

**Class**: `Undo`

**Files to create**:

1. `src/format-whisper.js`
2. `tests/format-whisper.test.js`

**Files to modify**: `none`

**Files to delete**: `none`

- Write the failing tests first, in `tests/format-whisper.test.js`:
  `formatWhisper('Ada')` answers `hello, ada...`; an empty name, a name of
  spaces alone and no name each answer `hello, there...`.
- Then write `src/format-whisper.js`, exporting `formatWhisper`, in the style
  of `src/format-greeting.js`. Change no other file.

---
