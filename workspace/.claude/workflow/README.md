# The workflow tooling

This directory holds two tools that run inside Claude Code:

- the **regulator** (`bin/regulate.js`, `bin/debug.js`, `src/regulator/`), which decides
  whether a Bash command may run;
- the **workflow generator** (`bin/write-sidecar.js`, `bin/validate-plan.js`,
  `bin/generate-workflow.js`, `bin/record-progress.js`, `bin/show-progress.js`,
  `bin/measure-run.js`, `src/generator/`), which this document describes.

The generator turns a plan into a workflow that the `Workflow` tool runs, and it
finds every structural fault of the plan before a worker starts on a step. Its
pipeline: derive the execution structure of a plan from its steps, check the
plan, write the workflow script, and record what each run answered.

`/plan-execution` writes a plan and its sidecar. `/execute` validates the plan,
generates the script, runs it and records the run. Each command states what a
person decides at that point; this document states what each part of the tooling
is for and where its rules live.

**The code is the authority on behaviour.** Each module states its rules in its
doc comment, and its test in `tests/generator/` proves them. This document
points to them and does not restate them.

## The three files of a plan

A plan carries three files with one name. To rename a plan, rename all three.

| The file                      | What it holds                                      | Who writes it                                                                           |
| :---------------------------- | :------------------------------------------------- | :-------------------------------------------------------------------------------------- |
| `plans/<plan>.md`             | the prose: the phases, the steps and the decisions | a person, with `/plan-execution`                                                        |
| `plans/<plan>.plan.json`      | the groups, the dependencies and the step classes  | derived by `bin/write-sidecar.js` or `bin/generate-workflow.js`; a person can change it |
| `plans/<plan>.progress.jsonl` | one line for each agent of each run                | `bin/record-progress.js`, and it alone                                                  |

## The entries

Run each entry from the project root, because `record-progress` writes paths
relative to the current directory. No build goal wraps them. An entry that gets
no argument prints what it needs.

| The entry                  | Its purpose                                                                                                            | Who runs it                   |
| :------------------------- | :--------------------------------------------------------------------------------------------------------------------- | :---------------------------- |
| `bin/write-sidecar.js`     | derives the sidecar of a plan; replaces a sidecar that exists only when told to, and otherwise says how the two differ | `/plan-execution`, at its end |
| `bin/validate-plan.js`     | says whether a plan can run: every structural fault, one line each; it writes nothing                                  | both commands, and the check  |
| `bin/floor-of.js`          | names the floor of each file it is given, and the entry of the boundary map that sets it; it writes nothing           | the check                     |
| `bin/generate-workflow.js` | writes the workflow script of the NEXT run of a plan, beside the plan, and prints its path (with `--runner copilot`, the path of the Copilot runner)                           | `/execute`                    |
| `bin/record-progress.js`   | records a run in the progress file, and prints where the run is and which agent is stuck                               | `/execute`, at each poll      |
| `bin/show-progress.js`     | prints where a plan stands, or, with `--lessons`, what its runs learned                                                | a person, or `/execute`       |
| `bin/measure-run.js`       | reports what a run cost, for each agent                                                                                | `/execute`, after a run       |
| `bin/generate-copilot.js`  | writes the Copilot CLI agents and skills in `.github/` from `.claude/agents/` and `.claude/commands/`; with `--check`, says which differ | a person, after editing a role or a command |
| `bin/run-copilot.js`       | runs the generated script of a plan under Copilot CLI, one `copilot` process for each agent, and records its progress; `generate-workflow.js --runner copilot` writes `plans/<plan>.copilot.mjs`, which calls it | a person, under Copilot CLI |

Where each entry takes its rules:

- `write-sidecar.js`, `validate-plan.js` and `generate-workflow.js` check a plan
  with `src/generator/validate-plan.js`. A plan with no sidecar is checked as
  derived, and only `write-sidecar.js` and `generate-workflow.js` write one.
- `generate-workflow.js` builds the run with `src/generator/build-run-shape.js`,
  which leaves out the steps the progress file records as complete, and writes it
  with `src/generator/write-script.js`.
- `record-progress.js` derives each line it appends with
  `src/generator/progress-lines-of.js`, and reads the live state with
  `src/generator/run-progress-of.js`. An append is safe at every poll.
- `show-progress.js` reads with `src/generator/progress-report-of.js` and
  `src/generator/lesson-lines.js`. It needs a sidecar.
- `measure-run.js` counts with `src/generator/agent-timing-of.js` and
  `src/generator/run-timing-lines.js`, whose doc comments state what each figure
  does NOT measure.

## The transient directory

The transient directory holds the gate logs, the regulator debug input and the
scratch scripts an agent writes; the script and the groups file of a run are
beside the plan. `src/transient-dir.js` reads `CLAUDE_TRANSIENT_DIR`, with
`/tmp/claude-transient` as the default. Set the variable for the whole Claude
Code session, or the readers look in different places. The directory also holds
the markers of side effects, under `<transient dir>/<plan name>/`, which the
step lists name; `/plan-execution` states the rule.

## What a run does

The generated script runs the groups of the plan in order:

1. **Leading gate** — only on a restart. It proves the tree the stopped run left
   behind, before any step runs.
2. **Each group** — its steps run in stages, one `workflow-worker` agent each.
3. **Serial gate** — after each group but the last, one `workflow-gate` agent
   runs the goal `workflow-serial-gate` over the merged tree.
4. **Barrier** — after the last group, one `workflow-gate` agent runs the goal
   `workflow-final-gate`.
5. **Check** — one `workflow-check` agent tries to refute the claim of each step
   the run sent.

`src/generator/write-script.js` states the shape of a run, and
`src/generator/script-preamble.js` states the answer schema of each role. The
roles are the definitions in `.claude/agents/`, and `makefile` is the authority
on what each gate goal runs.

## What a run closes alone

Decision4 lets an unattended run close only Undo. A run's **ceiling** is the
highest class it may close alone, and it is `Undo` unless the plan states
another, with its reason, on one line of the Implementation Plan:

```markdown
**Ceiling**: `Repair` — the team reviews every run before it merges
```

Raising the ceiling is a recorded decision, so a raised ceiling with no reason
is a fault (`src/generator/ceiling-faults.js`; `src/generator/ceiling-of.js`
states the default).

- **Held steps.** Each step whose class is above the ceiling, and each step
  that waits for one, directly or not, is **held**: the run never sends it
  (`src/generator/held-steps-of.js`). `build-run-shape.js` leaves it out with
  the reason `heldForAPerson`.
- **The handback.** `generate-workflow.js` writes `plans/<plan>.handback.md`
  beside the script whenever it holds a step (`src/generator/handback-of.js`).
  It is where a person receives each held step: the step, its class, the floor
  that set it, why it is held, and the empty shape of what Decision4 (section
  7) asks for at that class. The script cannot write a file, so it ends with a
  line that names the held steps and the handback, and its answer carries
  `held`. The held steps are known before the run starts.
- **Progress.** `show-progress.js` lists the held steps in their own block,
  apart from the steps a run failed, and leaves them out of what the next run
  sends.

### What the check reads of a class

The check prompt carries the ceiling of the run and the class of each step it
sent. The check refutes a claim whose change reaches above the class of its
step, with the repair `aboveItsClass`: a file the boundary map floors higher,
which `bin/floor-of.js <file>...` names, or, for an Undo step, a change a revert
does not put right. A person decides what happens next; no run acts on it.

## Recording a run

No agent of a run writes a record. Each agent answers a schema, and
`bin/record-progress.js` derives the progress file from those answers. The
progress file is the append-only audit trail of the plan, and it decides which
steps the next run sends: `src/generator/completed-steps-of.js` states when a
step is complete.

## The notation

### The sidecar

`plans/<plan>.plan.json` holds ONE JSON object with three fields and no other
key. **The plan document states no execution structure**: nothing reads a fenced
block inside a document.

- **`groups`** is the run order: an array of a `name` and the `steps` it holds.
  Every step of the Implementation Plan is in exactly one group.
- **`dependencies`** is a map keyed by the step that WAITS; its value lists the
  steps it waits for.
- **`classes`** is a map from each step to its Decision4 class, carried from the
  `**Class**` line of the step body (see [the class of a step](#the-class-of-a-step)).

The sidecar holds no file list, no gate and no barrier: the file lists of the
step bodies are the file boundaries, and the groups place the gates. The stages
of a group are derived (`src/generator/derive-stages.js`) and never written.
`src/generator/read-execution-plan.js` states what the reader accepts.

### The files of a step

A step body states three write lists (`**Files to create**`,
`**Files to modify**`, `**Files to delete**`), whose union is the file boundary
of the step, and an optional `**Files used**` list: the files of other steps it
imports, reads or needs. `src/generator/read-file-list.js` states the forms of a
list. The validator compares the paths and the step numbers that a body names
with its write lists and its `Files used` list
(`src/generator/undeclared-path-faults.js`,
`src/generator/undeclared-step-faults.js`).

### The class of a step

Each step body states one class of
[Decision4](https://github.com/Habitat-Thinking/decision4/blob/v1.0.1/DECISION4.md),
on a `**Class**` line beside its file lists:

```markdown
**Class**: `Undo`
```

The class answers one question: "if this turns out to be wrong, what does it
take to put it right?" The four classes, from the lowest to the highest, are
`Undo` (a revert), `Repair` (real work inside the team), `Migrate` (a change
coordinated with other people) and `Answer` (an explanation to someone outside
the team, because nothing unmakes it). `src/generator/read-step-class.js` states
the forms of the line, and `src/generator/step-class-faults.js` states the
faults: a step with no class, with two, or with a name that is not a class, and
a sidecar whose `classes` disagree with the prose. The prose is the authority,
and the sidecar carries it.

### The boundary map

A project may keep a Decision4 boundary map, `boundary-map.yaml`, at its root.
It marks where the ground changes: each entry selects files and sets the
lowest class, the **floor**, that a change to them may take. The map is
optional; a project without one enforces no floor, and its output is unchanged.

```yaml
version: 1
precedence: highest-floor-wins
entries:
  - select: { paths: ["src/billing/**"] }
    floor: Migrate
    put_right: "Other teams read these reports; changing them back needs them"
    answerer: "Billing lead"
```

- **The schema.** `src/generator/read-boundary-map.js` validates the map against
  the vendored schema of Decision4 1.0.1 (`decision4/boundary-map.schema.json`,
  MIT; see `decision4/README.md`). A map the schema refuses stops every entry
  that checks a plan.
- **The floors.** Each step may write the union of its write lists. The highest
  floor of those files (`src/generator/floor-of-path.js`; the highest floor
  wins) is the lowest class the step may state. A step below it is a fault that
  names the file, the floor and the entry (`src/generator/boundary-floor-faults.js`):
  raise the class, or change the map on the record.
- **Map gaps.** A path the map does not cover is no fault. `validate-plan.js`
  logs it as a map gap, before its verdict, so whoever curates the map can
  close it (`src/generator/boundary-notes.js`).
- **Selectors.** The factory reads the `paths` selector, with `*`, `?` and `**`
  (`src/generator/glob-matches.js`). An entry that states any other selector
  (`config_keys`, `data_stores`, `external_apis`, `credentials`,
  `environments`) sets no floor here, and `validate-plan.js` names it as "not
  read by the factory".

### The derived sidecar

The sidecar is derived from the step bodies alone, so the structure of a run
follows from the phases and the file lists that the author writes:

- the dependencies come from the files that two steps write and from the
  `Files used` lists (`src/generator/derive-dependencies.js`);
- the groups are whole phases, packed in phase order up to a cap of files
  (`src/generator/derive-groups.js`);
- the classes are the `**Class**` lines of the step bodies, as written
  (`src/generator/derive-execution-plan.js`);
- the cap is the variable `CLAUDE_WORKFLOW_GROUP_FILES`
  (`src/generator/group-file-cap.js`). Set it for the whole session, or the
  writer and the validator use different caps.

**A sidecar that exists wins.** A person can change it, for example to split a
group. No entry compares it with the derived plan or replaces it, except
`bin/write-sidecar.js` with `--replace`, and the validator checks it as it is
written.

## The worked example

The whole text of one sidecar, `plans/a-plan.plan.json`:

```json
{
  "groups": [
    { "name": "A", "steps": ["1.1", "1.2", "1.3"] },
    { "name": "B", "steps": ["2.1", "2.2"] }
  ],
  "dependencies": {
    "1.2": ["1.1"],
    "1.3": ["1.1"],
    "2.2": ["1.3", "2.1"]
  },
  "classes": {
    "1.1": "Undo",
    "1.2": "Undo",
    "1.3": "Undo",
    "2.1": "Undo",
    "2.2": "Undo"
  }
}
```

Group `A` runs `1.1` first, then `1.2` and `1.3` at the same time. A gate runs at
the end of `A`. In group `B`, `2.2` waits only for `2.1`, because group `A`
already satisfied its wait for `1.3`. The barrier runs after `B`, and the check
after the barrier.

A step of `plans/a-plan.md` that this sidecar runs:

```markdown
#### Step 1.1: Greeting with a title

**Class**: `Undo`

**Files to create**: `none`

**Files to modify**:

1. `src/format-greeting.js`
2. `tests/format-greeting.test.js`

**Files to delete**: `none`

- Write the failing test first: a title goes before the name.
```

## What the check refuses

`src/generator/plan-checks.js` holds every check of a plan, one entry of one
array, and its doc comment states what each check refuses and why.
`tests/generator/validate-plan.test.js` shows each fault with an example. Each
fault line names the step, or the whole plan, and says what is wrong, so the
author repairs from the line.

## Extending the notation

The three fields are the whole notation; the reader refuses a sidecar that
states a model, an effort, an isolation flag or any other key. When a plan needs
something the three fields cannot say:

1. **Say so in the plan and stop.** Do not invent a key in one plan: the reader
   refuses it, and a shape that only one plan holds is a shape no program reads.
2. **Agree the shape with whoever maintains the notation.** One notation serves
   every plan.
3. **Add the shape to the code, test first**: `src/generator/read-execution-plan.js`
   lets the new key through, and `src/generator/plan-checks.js` gets a check for
   each way the new shape can be wrong.
4. **Describe the shape here and in `/plan-execution`**, which is what an author
   reads while writing a plan.

## What the generator holds

- `src/generator/read-execution-plan.js` — one sidecar file, read whole
- `src/generator/read-plan-steps.js` — every step of the Implementation Plan
  section, with its number, its title, its body and its line range
- `src/generator/read-file-list.js` — the paths of one file-list heading of a
  step body
- `src/generator/read-step-files.js` — the file boundary of one step: the union
  of its three write lists
- `src/generator/read-step-class.js` — the class lines of one step body
- `src/generator/decision-classes.js` — the four classes of Decision4, in order
- `src/generator/step-class-faults.js` — a step with no class, two classes or a
  name that is no class, and a sidecar that disagrees
- `src/generator/read-boundary-map.js` — the boundary map, validated against
  the vendored Decision4 schema
- `src/generator/glob-matches.js` — one glob of the `paths` selector
- `src/generator/floor-of-path.js` — the entry that floors one path highest
- `src/generator/boundary-floor-faults.js` — a step whose class is below the
  floor of a file it may write
- `src/generator/boundary-notes.js` — the map gaps and the selectors the
  factory does not read
- `src/generator/read-plan-ceiling.js`, `src/generator/ceiling-of.js`,
  `src/generator/ceiling-faults.js` — the ceiling a plan states, its default,
  and its faults
- `src/generator/held-steps-of.js` — the steps a run holds for a person
- `src/generator/handback-of.js` — the text of the handback
- `src/generator/group-file-cap.js` — the cap of files for each group, from the
  environment
- `src/generator/derive-dependencies.js` — the dependencies of a plan, from the
  files its steps write and use
- `src/generator/derive-groups.js` — the groups of a plan: whole phases, packed
  up to the cap
- `src/generator/derive-execution-plan.js` — the groups and dependencies of a
  plan text, in the shape of the sidecar
- `src/generator/sidecar-differences.js` — how a sidecar differs from the
  derived plan
- `src/generator/derive-stages.js` — the stages of one group, in run order
- `src/generator/validate-plan.js` — every structural fault of a plan
- `src/generator/plan-checks.js` — every check of a plan, as one array
- `src/generator/undeclared-path-faults.js` — a path that a step body names,
  which an earlier step writes and the step does not list
- `src/generator/undeclared-step-faults.js` — the number of an earlier step that
  a step body names, where the two steps share no file
- `src/generator/marker-use-faults.js` — a used marker that no step writes
- `src/generator/build-run-shape.js` — the groups and stages this run sends,
  without the steps already complete
- `src/generator/write-script.js` — the workflow script of one plan, as text
- `src/generator/script-preamble.js` — the answer schemas and the prompts of each
  role
- `src/generator/read-progress-lines.js` — the progress file as lines
- `src/generator/progress-lines-of.js` — the lines a journal adds to the progress
  file
- `src/generator/completed-steps-of.js` — the completeness rule, over the
  progress file alone
- `src/generator/progress-report-of.js` — the human-readable status of one
  progress file
- `src/generator/run-progress-of.js` — the live state of one run: which agent
  died and which is stuck
- `src/generator/label-of-agent.js` — what one agent is doing, from the head of
  its transcript
- `src/generator/lesson-lines.js` — every lesson the progress file holds
- `src/generator/agent-timing-of.js` — the cost of one agent, from its transcript
- `src/generator/run-timing-lines.js` — the report of what a run cost
- `tests/generator/` — one test file for each module, and one integration test
  for each entry

## The Copilot CLI files

The three roles also run as Copilot CLI custom agents,
`.github/agents/<role>.agent.md`, and the four commands as Copilot CLI skills,
`.github/skills/<command>/SKILL.md`, which Copilot runs as `/<command>`. They
are generated, never edited: change the definition in `.claude/agents/` or the
command in `.claude/commands/`, and run
`node .claude/workflow/bin/generate-copilot.js` from the project root.
`src/copilot/copilot-agent-of.js` and `src/copilot/copilot-skill-of.js` state
how each maps, and name in each generated file the instructions that do not
carry over to Copilot CLI. A skill of `.github/skills/` wins over the command of
`.claude/commands/` with the same name, which Copilot also reads. `tests/copilot/copilot-files-match.test.js` fails when a
generated file and its source disagree, so the gates catch an edit that skipped
the generator.
