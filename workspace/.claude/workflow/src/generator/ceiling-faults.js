import { decisionClasses, isDecisionClass } from './decision-classes.js';
import { readPlanCeiling } from './read-plan-ceiling.js';

const CLASS_LIST = `${decisionClasses.slice(0, -1).join(', ')} or ${decisionClasses.at(-1) ?? ''}`;

/**
 * The faults of the ceiling a plan states.
 *
 * Two ceiling lines are a fault, because a run has one ceiling. A name that is
 * not a class is a fault. A ceiling above Undo with no reason is a fault:
 * Decision4 makes raising a ceiling a recorded decision, and the reason is the
 * record. A plan with no ceiling line has no fault; its ceiling is Undo.
 */
export const ceilingFaults = ({ planText }) => {
	const stated = readPlanCeiling(planText);

	if (stated.length > 1) {
		return [{ step: '', fault: `the plan states ${stated.length} **Ceiling** lines, and a run has one ceiling` }];
	}
	return stated.flatMap(({ name, reason }) => {
		if (!isDecisionClass(name)) {
			return [{ step: '', fault: `the plan states the ceiling "${name}", and a ceiling is ${CLASS_LIST}` }];
		}
		return name !== 'Undo' && reason === ''
			? [{ step: '', fault: `the plan raises the ceiling to "${name}" and states no reason; raising a ceiling is a recorded decision, so state why after the class` }]
			: [];
	});
};
