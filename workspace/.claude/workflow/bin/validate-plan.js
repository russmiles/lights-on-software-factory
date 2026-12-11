import { existsSync, readFileSync } from 'node:fs';

import { deriveExecutionPlan } from '../src/generator/derive-execution-plan.js';
import { groupFileCap } from '../src/generator/group-file-cap.js';
import { boundaryNotes } from '../src/generator/boundary-notes.js';
import { boundaryMapAt, boundaryMapPath } from '../src/generator/read-boundary-map.js';
import { readExecutionPlan } from '../src/generator/read-execution-plan.js';
import { readPlanSteps } from '../src/generator/read-plan-steps.js';
import { streamsOf } from '../src/generator/streams-of.js';
import { validatePlan } from '../src/generator/validate-plan.js';
import { transientDir } from '../src/transient-dir.js';

const USAGE = 'validate-plan: name the plan to check, for example: node .claude/workflow/bin/validate-plan.js plans/a-plan.md',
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
			? readExecutionPlan({ path, text: textOf(path) })
			: deriveExecutionPlan({ planText, groupFileCap: cap });
	},
	checkedOf = ({ planPath, mapPath }) => {
		const cap = groupFileCap(process.env),
			planText = textOf(planPath),
			boundaryMap = boundaryMapAt(mapPath),
			transient = transientDir(process.env),
			faults = validatePlan({
				planPath,
				planText,
				block: executionPlanOf({ planPath, planText, cap }),
				groupFileCap: cap,
				pathExists: existsSync,
				transientDir: transient,
				boundaryMap
			}),
			notes = boundaryNotes({ steps: readPlanSteps(planText), boundaryMap, transientDir: transient });

		return faults.length === 0
			? { out: [...notes, `${planPath}: no fault`].join('\n'), error: '', status: 0 }
			: { out: notes.join('\n'), error: faults.map(lineOf).join('\n'), status: 1 };
	},
	answerOf = ([planPath], { mapPath = boundaryMapPath } = {}) => {
		if (planPath === undefined) {
			return { out: '', error: USAGE, status: 1 };
		}
		try {
			return checkedOf({ planPath, mapPath });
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
