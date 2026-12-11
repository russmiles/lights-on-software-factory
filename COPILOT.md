# The factory under GitHub Copilot CLI

The factory runs under Claude Code, and it also runs under GitHub Copilot CLI.
Both harnesses read the same plans, run the same generated workflow script,
are refused by the same regulator with the same reasons, are linted by the
same hook, and record progress in the same file. Nothing about Claude Code
changes: every Copilot file is generated from a Claude Code source, or reads
it.

## What Copilot reads

| File                                  | What it is                                                         | Made by                          |
| :------------------------------------ | :----------------------------------------------------------------- | :------------------------------- |
| `workspace/.github/hooks/factory.json` | the regulator before each shell command, the lint hook after each edit | by hand; runs `bin/copilot-hook.js` |
| `workspace/.github/agents/*.agent.md` | the three roles: worker, gate, check                               | `bin/generate-copilot.js`        |
| `workspace/.github/skills/*/SKILL.md` | the four commands, as `/impact-analysis`, `/plan-execution`, `/execute`, `/regulator` | `bin/generate-copilot.js`        |

Change the Claude Code source (`.claude/agents/`, `.claude/commands/`) and run
`node .claude/workflow/bin/generate-copilot.js`; `--check` says which
generated file differs, and the tests fail on any difference. Each generated
file starts with a section, "Under Copilot CLI", that names the instructions
that do not carry over and what stands in for them.

**Copilot CLI loads a folder's hooks and custom agents only where it trusts
the folder.** A new container trusts none, and then a session runs with no
regulator, no lint hook and no role instructions, silently. The runner starts
each `copilot` process with `--trust-folder`, which trusts the working
directory for that session alone. In `make copilot`, answer Copilot's trust
question with yes, or start it with `--trust-folder`.

Copilot CLI also reads `.claude/settings.json` and `.claude/settings.local.json`,
so it would run each Claude Code hook too. The hook entries see that a call
comes from Copilot (`COPILOT_CLI=1` and no `transcript_path`) and answer
nothing, so each hook runs once. [REGULATOR.md](REGULATOR.md) and
[LINTER-HOOK.md](LINTER-HOOK.md) state the details.

## Running a plan

Copilot CLI has no Workflow tool, so the factory runs the generated script
itself:

```bash
node .claude/workflow/bin/generate-workflow.js --runner copilot plans/<plan>.md
node plans/<plan>.copilot.mjs
```

The first command writes the same `plans/<plan>.workflow.mjs` that `/execute`
hands the Workflow tool, and a small runner beside it. The runner
(`bin/run-copilot.js`) runs the script under Node:

- **One `copilot` process for each agent**, running the custom agent of its
  role (`--agent workflow-worker` and so on), with the role in `FACTORY_ROLE`,
  so the hooks apply the rules of that role.
- **The schema of each agent** is in its prompt. An answer that breaks it is
  sent back in the same session (`--resume`) with the faults, at most twice;
  an answer that still breaks it counts as an agent that died, and the script
  starts it again, as under Claude Code.
- **The same groups, gates, rework, barrier and check**, because it is the same
  script. Where the plan states Decision4 classes, the same ceiling applies:
  a step above it is never sent, and its handback is written beside the plan
  (see [DECISION4.md](DECISION4.md)).
- **The same record.** Each agent leaves what a Workflow agent leaves: a line
  in `journal.jsonl`, a meta file and a transcript, under
  `$COPILOT_HOME/factory-runs/cp_<time>/` (`~/.copilot` when `COPILOT_HOME` is
  not set). The runner runs `record-progress.js` as each agent ends, states
  the outcome at the end, and prints what `show-progress.js` and
  `measure-run.js` answer. Neither tool knows which harness ran.
- **The token goes to `copilot` alone.** The runner passes
  `COPILOT_GITHUB_TOKEN` to each `copilot` process and to no other tool, and
  each process keeps it out of every shell it starts (`--secret-env-vars`).

The `/execute` skill says the same, for a session inside Copilot.

## The container

Copilot CLI's Alpine (musl) build does not start on arm64: version 1.0.122
and 1.0.125, on Node 24 and on Node 26, fail as the native addon loads. The
Linux (glibc) build runs. So Copilot has an image of its own, beside the
Alpine image of Claude Code, which does not change:

```bash
make copilot-init                                    # build vm/copilot/Dockerfile, then npm ci in it
export COPILOT_GITHUB_TOKEN=$(gh auth token)         # or a token with the Copilot Requests permission
make copilot                                         # Copilot CLI in workspace/
make copilot-shell                                   # a shell, to run node plans/<plan>.copilot.mjs
```

The goals mount the repository as `make claude` does, and two git-ignored
folders: `.copilot-home/` as `~/.copilot`, so the sessions and the transcript
directories of each run are kept, and `.copilot-node-modules/` over
`workspace/node_modules`. The test tools load native bindings that differ
between musl and glibc (jest's resolver does), so each image keeps its own
`node_modules`: `make init` installs Alpine's, and `make copilot-init`
installs the Copilot image's. A run in one image never changes the other's.

## What differs

| Under Claude Code                         | Under Copilot CLI                                               |
| :---------------------------------------- | :-------------------------------------------------------------- |
| `/execute` hands the script to the Workflow tool | `node plans/<plan>.copilot.mjs` runs it                   |
| a schema is enforced by the tool          | a schema is in the prompt; faults are sent back, at most twice  |
| `/loop` polls `record-progress.js`        | the runner records progress as each agent ends                   |
| `resumeFromRunId` replays finished agents | a restart is the same new script, which sends only what is not recorded done |
| cache reads per message                   | cache reads once per session, on its last message                |
| `AskUserQuestion`                         | the `ask_user` tool, in the generated skills                     |

`copilot workflow run` exists, but it needs experimental mode, an extension
and usage-based billing, so the factory does not use it.

## Versions

| What                               | Version                                   |
| :--------------------------------- | :---------------------------------------- |
| Copilot CLI, in its image          | 1.0.122 (`COPILOT_VERSION` in `vm/copilot/Dockerfile`) |
| Node, in the Copilot image         | 24.24.0 (`node:24-bookworm-slim`)         |
| Claude Code, in the Alpine image   | 2.1.325 (`workspace/package.json`)        |
| Node, in the Alpine image          | 24.18.1 (Alpine `nodejs`)                 |
