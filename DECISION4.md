# Decision4 in the factory

[Decision4](https://github.com/Habitat-Thinking/decision4/blob/v1.0.1/DECISION4.md)
sorts every change by what it takes to put it right. The factory uses it to
decide what an unattended run may finish alone, and what it hands back to a
person. Read the canonical text for the definitions; this page says how the
factory applies them.

Decision4, by Habitat Thinking (CC BY 4.0). The factory follows version 1.0.1
(tag `v1.0.1`, commit `4429f82`), and vendors its boundary-map schema, with its
MIT licence, in `workspace/.claude/workflow/decision4/`.

## The four classes, in short

| Class     | How a wrong change is put right                                 |
| :-------- | :-------------------------------------------------------------- |
| `Undo`    | a revert, and nothing outside the change notices                |
| `Repair`  | more work, because a revert alone no longer puts it right       |
| `Migrate` | everything that depends on it moves too, on a decided path      |
| `Answer`  | someone with standing answers for it; no amount of work does    |

Each class is above the one before it. These lines are a reminder, not the
definitions.

## What the factory does with them

1. **Every step states its class.** `/plan-execution` asks for one, and
   writes it as a `**Class**:` line under the step heading and into the
   sidecar. `validate-plan.js` refuses a step with no class, two classes, or a
   name that is not a class. A step with no class is never treated as Undo.
2. **The boundary map sets floors.** `workspace/boundary-map.yaml` says where
   the ground changes: each entry selects files by `paths` and gives them a
   floor. A step that writes a file is at least that file's floor; the highest
   floor wins. `validate-plan.js` refuses a step below a floor, and logs a
   file no entry covers as a map gap. A gap is a note, not a fault. The factory
   reads only the `paths` selector, and says so for an entry that uses others.
3. **A run closes only Undo.** The ceiling of a run is `Undo` unless the plan
   raises it on a `**Ceiling**:` line, with the reason. Raising it is a
   recorded decision, never the agent's.
4. **Steps above the ceiling are held.** `generate-workflow.js` leaves out
   each step above the ceiling, and each step that waits for one, and writes
   `plans/<plan>.handback.md`: for each held step, its class, the floor that
   set it, why it is held, and the shape of what a person supplies at that
   class. `show-progress.js` lists held steps apart from failed ones.
5. **The check reads each class.** The last reader of a run gets the ceiling
   and the class of each step it sent, and refutes a step whose change reaches
   above its class (`aboveItsClass`). `floor-of.js` names the floor of each
   file it reads.

The workflow README (`workspace/.claude/workflow/README.md`) gives the notation
and every entry point.

## The example

`workspace/plans/decision4-example.md` has two steps. Step 1.1 adds a module
that nothing reads: Undo. Step 1.2 renames the export of
`src/format-greeting.js`, which `workspace/boundary-map.yaml` floors at
Migrate, because every caller moves with it. The plan states no ceiling, so
`/execute` sends step 1.1, holds step 1.2, and writes
`plans/decision4-example.handback.md` for a person to choose how the rename
goes.

```bash
node .claude/workflow/bin/validate-plan.js plans/decision4-example.md
node .claude/workflow/bin/generate-workflow.js plans/decision4-example.md
node .claude/workflow/bin/show-progress.js plans/decision4-example.md
```

## Versions

| What                         | Version                                |
| :--------------------------- | :------------------------------------- |
| Decision4                    | 1.0.1 (`v1.0.1`, `4429f82`)            |
| Claude Code, in the container | 2.1.325 (`workspace/package.json`)    |
| Node, in the container       | 24.18.1 (Alpine `nodejs`)              |
| Ajv, which reads the map     | 8.20.0                                 |
| yaml, which parses the map   | 2.9.1                                  |
