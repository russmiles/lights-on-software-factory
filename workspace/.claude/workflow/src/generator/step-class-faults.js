import { decisionClasses, isDecisionClass } from './decision-classes.js';
import { readStepClass } from './read-step-class.js';

const CLASS_LIST = `${decisionClasses.slice(0, -1).join(', ')} or ${decisionClasses.at(-1) ?? ''}`,
	proseFaultsOf = ({ step, stated }) => {
		if (stated.length === 0) {
			return [{ step, fault: `this step states no **Class** line; ask "if this turns out to be wrong, what does it take to put it right?" and state ${CLASS_LIST}` }];
		}
		if (stated.length > 1) {
			return [{ step, fault: `this step states ${stated.length} **Class** lines, and a step states one class` }];
		}
		const [name = ''] = stated;

		return isDecisionClass(name) ? [] : [{ step, fault: `this step states the class "${name}", and a class is ${CLASS_LIST}` }];
	},
	sidecarFaultsOf = ({ step, stated, classes }) => {
		const [name = ''] = stated,
			carried = classes[step];

		if (stated.length !== 1 || !isDecisionClass(name)) {
			return [];
		}
		if (carried === undefined) {
			return [{ step, fault: `the sidecar states no class for this step, and the prose states "${name}"; write the sidecar again` }];
		}
		return carried === name ? [] : [{ step, fault: `the sidecar states the class "${carried}" for this step, and the prose states "${name}"` }];
	},
	strayFaultsOf = ({ steps, classes }) => Object.keys(classes)
		.filter((step) => !steps.some((one) => one.step === step))
		.map((step) => ({ step, fault: 'the sidecar states a class for this step, and the prose states no step heading for it' }));

/**
 * The faults of the class of each step.
 *
 * Every step of the Implementation Plan states one class of Decision4 on a
 * `**Class**:` line, and `read-step-class.js` states the forms of that line. A
 * step with no class line is a fault, because an unclassified step is never
 * Undo and the run cannot know what it may close. A step with two class lines
 * is a fault, and so is a name that is not one of the four classes.
 *
 * The sidecar carries the class of each step under `classes`, so a run reads
 * it beside the groups. The prose is the authority: a sidecar that states no
 * class for a classified step, or another class, is a fault, and so is a
 * sidecar class for a step the prose does not state. A block with no `classes`
 * carries none.
 */
export const stepClassFaults = ({ steps, block }) => {
	const classes = block.classes ?? {};

	return [
		...steps.flatMap(({ step, body }) => {
			const stated = readStepClass(body);

			return [...proseFaultsOf({ step, stated }), ...sidecarFaultsOf({ step, stated, classes })];
		}),
		...strayFaultsOf({ steps, classes })
	];
};
