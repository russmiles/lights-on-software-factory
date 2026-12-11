import { planChecks } from './plan-checks.js';
import { readPlanSteps } from './read-plan-steps.js';

/**
 * Every structural fault of a plan, in the order the checks run.
 *
 * The steps come from the plan text, and the parts together make the one
 * object `{ planText, steps, block, groupFileCap, pathExists, transientDir,
 * boundaryMap }` that each check of `planChecks` reads. `plan-checks.js` states what the checks answer.
 * `pathExists` takes a path and answers whether it is in the tree, so no check
 * reads the file system itself. `transientDir` is the transient directory of the
 * session, which the caller reads from the environment, so no check reads an
 * environment variable; with no `transientDir`, no used path is a marker.
 * `boundaryMap` is the Decision4 boundary map the caller read
 * (`read-boundary-map.js`), or `null` where the project has none.
 *
 * A fault of the whole plan states an empty step, because it sits at no step.
 */
export const validatePlan = ({ planPath, planText, block, groupFileCap, pathExists, transientDir, boundaryMap = null }) => {
	const plan = { planText, steps: readPlanSteps(planText), block, groupFileCap, pathExists, transientDir, boundaryMap };

	return planChecks.flatMap((check) => check(plan)).map(({ step, fault }) => ({ planPath, step, fault }));
};
