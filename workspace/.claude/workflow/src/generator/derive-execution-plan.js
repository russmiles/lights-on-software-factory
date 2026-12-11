import { deriveDependencies } from './derive-dependencies.js';
import { deriveGroups } from './derive-groups.js';
import { readFileList } from './read-file-list.js';
import { readPlanSteps } from './read-plan-steps.js';
import { readStepClass } from './read-step-class.js';
import { readStepFiles } from './read-step-files.js';

const writesOf = (stepBody) => {
		const answer = readStepFiles(stepBody);

		return 'absentHeadings' in answer ? [] : answer.files;
	},
	filesOfStep = ({ step, body }) => ({
		step,
		writes: writesOf(body),
		uses: readFileList({ stepBody: body, heading: 'Files used' }) ?? []
	}),
	classesOf = (steps) => Object.fromEntries(steps.flatMap(({ step, body }) => {
		const stated = readStepClass(body);

		return stated.length === 1 && stated[0] !== '' ? [[step, stated[0]]] : [];
	}));

/**
 * The execution plan of a plan text, in the shape a sidecar states:
 * `{ groups, dependencies, classes }`.
 *
 * A step writes the union of its three write lists, and nothing when it lacks a
 * heading of them; it uses its `Files used` list. `derive-dependencies.js` and
 * `derive-groups.js` state the rules.
 *
 * `classes` carries the class each step states on its one `**Class**:` line,
 * as written; a step with no such line, or with two, carries none, and the plan
 * checks answer it.
 */
export const deriveExecutionPlan = ({ planText, groupFileCap }) => {
	const stated = readPlanSteps(planText),
		steps = stated.map(filesOfStep);

	return { groups: deriveGroups({ steps, groupFileCap }), dependencies: deriveDependencies(steps), classes: classesOf(stated) };
};
