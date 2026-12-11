import { isDecisionClass } from './decision-classes.js';
import { readPlanCeiling } from './read-plan-ceiling.js';

const DEFAULT = { name: 'Undo', reason: 'Decision4: an unattended run closes only Undo', stated: false };

/**
 * The ceiling of a plan's runs: the highest class a run may close alone.
 *
 * Decision4 lets an unattended run close only Undo, so the ceiling is Undo
 * unless the plan states one valid ceiling line; raising it is a recorded
 * decision, and the line carries its reason. A plan whose ceiling lines are
 * faulty keeps the default here, and `ceiling-faults.js` names the fault, so a
 * run never rises above Undo on a line nobody could read.
 */
export const ceilingOf = (planText) => {
	const stated = readPlanCeiling(planText),
		[only] = stated;

	return stated.length === 1 && only !== undefined && isDecisionClass(only.name) && (only.name === 'Undo' || only.reason !== '')
		? { name: only.name, reason: only.reason, stated: true }
		: DEFAULT;
};
