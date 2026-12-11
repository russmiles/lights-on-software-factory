import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';

import { buildRunShape } from '../src/generator/build-run-shape.js';
import { ceilingOf } from '../src/generator/ceiling-of.js';
import { completedStepsOf } from '../src/generator/completed-steps-of.js';
import { deriveExecutionPlan } from '../src/generator/derive-execution-plan.js';
import { groupFileCap } from '../src/generator/group-file-cap.js';
import { handbackOf } from '../src/generator/handback-of.js';
import { heldStepsOf } from '../src/generator/held-steps-of.js';
import { boundaryMapAt, boundaryMapPath } from '../src/generator/read-boundary-map.js';
import { readExecutionPlan } from '../src/generator/read-execution-plan.js';
import { readPlanSteps } from '../src/generator/read-plan-steps.js';
import { readProgressLines } from '../src/generator/read-progress-lines.js';
import { streamsOf } from '../src/generator/streams-of.js';
import { validatePlan } from '../src/generator/validate-plan.js';
import { writeScript } from '../src/generator/write-script.js';
import { readProjectSettings } from '../src/project/read-project-settings.js';
import { transientDir } from '../src/transient-dir.js';

const USAGE = 'generate-workflow: name the plan to convert, for example: node .claude/workflow/bin/generate-workflow.js plans/a-plan.md (add --runner copilot to run it under Copilot CLI)',
	RUNNERS = ['claude', 'copilot'],
	MARKDOWN_SUFFIX = /\.md$/u,
	messageOf = (thrown) => thrown instanceof Error ? thrown.message : String(thrown),
	textOf = (planPath) => {
		try {
			return readFileSync(planPath, 'utf8');
		} catch (thrown) {
			throw new Error(`${planPath} cannot be read: ${messageOf(thrown)}`, { cause: thrown });
		}
	},
	lineOf = ({ planPath, step, fault }) => step === '' ? `${planPath}: ${fault}` : `${planPath} step ${step}: ${fault}`,
	sidecarPathOf = (planPath) => `${planPath.replace(MARKDOWN_SUFFIX, '')}.plan.json`,
	executionPlanOf = ({ planPath, planText, cap }) => {
		const path = sidecarPathOf(planPath);

		return existsSync(path)
			? { block: readExecutionPlan({ path, text: textOf(path) }), absentSidecar: '' }
			: { block: deriveExecutionPlan({ planText, groupFileCap: cap }), absentSidecar: path };
	},
	sidecarWrittenAt = ({ absentSidecar, block }) => {
		if (absentSidecar !== '') {
			writeFileSync(absentSidecar, `${JSON.stringify(block, null, '\t')}\n`);
		}
	},
	artefactPathOf = (planPath) => `${planPath.replace(MARKDOWN_SUFFIX, '')}.progress.jsonl`,
	recordOf = (planPath) => {
		const path = artefactPathOf(planPath);

		return existsSync(path) ? readProgressLines(textOf(path)) : [];
	},
	groupsOf = (shape) => shape.groups.map((group) => ({
		name: group.name,
		steps: group.stages.flat().map((one) => one.step)
	})),
	handbackWrittenAt = ({ directory, name, planPath, planText, ceiling, held, boundaryMap }) => {
		if (held.length > 0) {
			writeFileSync(join(directory, `${name}.handback.md`), handbackOf({
				planPath,
				ceiling,
				held,
				steps: readPlanSteps(planText),
				boundaryMap,
				transientDir: transientDir(process.env)
			}));
		}
	},
	importPathOf = (directory) => {
		const path = relative(directory, join(import.meta.dirname, 'run-copilot.js'));

		return path.startsWith('.') ? path : `./${path}`;
	},
	runnerTextOf = ({ planPath, directory }) => [
		`import { runCopilot } from ${JSON.stringify(importPathOf(directory))};`,
		'',
		`process.exit(await runCopilot({ planPath: ${JSON.stringify(planPath)} }));`,
		''
	].join('\n'),
	runnerWrittenAt = ({ planPath }) => {
		const directory = dirname(planPath),
			path = join(directory, `${basename(planPath, '.md')}.copilot.mjs`);

		writeFileSync(path, runnerTextOf({ planPath, directory }));
		return path;
	},
	writtenAt = ({ planPath, planText, block, boundaryMap }) => {
		const name = basename(planPath, '.md'),
			directory = dirname(planPath),
			path = join(directory, `${name}.workflow.mjs`),
			record = recordOf(planPath),
			completed = completedStepsOf(record),
			ceiling = ceilingOf(planText),
			held = heldStepsOf({ block, ceiling: ceiling.name, completed }),
			shape = buildRunShape({
				planText,
				block,
				completed,
				ranBefore: record.length > 0,
				heldSteps: held,
				ceiling: ceiling.name
			});

		writeFileSync(path, writeScript({ shape, planPath, gate: readProjectSettings().gate }));
		writeFileSync(join(directory, `${name}.groups.json`), `${JSON.stringify(groupsOf(shape), null, 2)}\n`);
		handbackWrittenAt({ directory, name, planPath, planText, ceiling, held, boundaryMap });
		return path;
	},
	generatedOf = ({ planPath, runner }) => {
		const cap = groupFileCap(process.env),
			planText = textOf(planPath),
			{ block, absentSidecar } = executionPlanOf({ planPath, planText, cap }),
			boundaryMap = boundaryMapAt(boundaryMapPath),
			faults = validatePlan({ planPath, planText, block, groupFileCap: cap, pathExists: existsSync, transientDir: transientDir(process.env), boundaryMap });

		if (faults.length > 0) {
			return { out: '', error: faults.map(lineOf).join('\n'), status: 1 };
		}
		sidecarWrittenAt({ absentSidecar, block });
		const script = writtenAt({ planPath, planText, block, boundaryMap });

		return { out: runner === 'copilot' ? runnerWrittenAt({ planPath }) : script, error: '', status: 0 };
	},
	runnerOf = (given) => {
		const at = given.indexOf('--runner');

		return at === -1 ? 'claude' : given[at + 1] ?? '';
	},
	answerOf = (given) => {
		const runner = runnerOf(given),
			planPath = given.find((one, at) => !one.startsWith('--') && given[at - 1] !== '--runner');

		if (planPath === undefined) {
			return { out: '', error: USAGE, status: 1 };
		}
		if (!RUNNERS.includes(runner)) {
			return { out: '', error: `--runner states "${runner}", and a runner is ${RUNNERS.join(' or ')}`, status: 1 };
		}
		try {
			return generatedOf({ planPath, runner });
		} catch (thrown) {
			return { out: '', error: messageOf(thrown), status: 1 };
		}
	};

const main = () => {
	const { stdout, stderr, status } = streamsOf(answerOf(process.argv.slice(2)));

	process.stdout.write(stdout);
	process.stderr.write(stderr);
	process.exit(status);
};

if (import.meta.url === `file://${process.argv[1]}`) {
	main();
}

export { answerOf };
