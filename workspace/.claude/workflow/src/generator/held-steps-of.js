import { rankOfClass } from './decision-classes.js';

const waitersOf = ({ step, dependencies }) => Object.entries(dependencies)
		.flatMap(([waiting, waitsFor]) => waitsFor.includes(step) ? [waiting] : []),
	dependentsOf = ({ held, dependencies }) => {
		const reached = new Map(),
			visit = ({ step, cause }) => waitersOf({ step, dependencies }).forEach((waiting) => {
				if (!held.has(waiting) && !reached.has(waiting)) {
					reached.set(waiting, cause);
					visit({ step: waiting, cause });
				}
			});

		held.forEach((step) => visit({ step, cause: step }));
		return reached;
	};

/**
 * The steps a run holds back for a person, in the order the groups state them.
 *
 * A step whose class ranks above the ceiling is held: Decision4 lets a run close
 * alone only what is at or under its ceiling. Each step that waits for a held
 * step, directly or through other steps, is held too, because the work it
 * builds on has not been done. A step the progress file records as complete is
 * never held, and nothing waits on a step that is done.
 *
 * Each held step answers `{ step, stepClass, heldFor }`: `heldFor` is `above`
 * for a step over the ceiling, or the number of the step above the ceiling that
 * it waits for. A step with no class in `classes` is never Undo, so it is held
 * as `Repair` where the ceiling is below that.
 */
export const heldStepsOf = ({ block, ceiling, completed = [] }) => {
	const done = new Set(completed),
		order = block.groups.flatMap((group) => group.steps).filter((step) => !done.has(step)),
		classOf = (step) => block.classes?.[step] ?? 'Repair',
		above = new Set(order.filter((step) => rankOfClass(classOf(step)) > rankOfClass(ceiling))),
		dependents = dependentsOf({ held: above, dependencies: block.dependencies });

	return order.flatMap((step) => {
		if (above.has(step)) {
			return [{ step, stepClass: classOf(step), heldFor: 'above' }];
		}
		return dependents.has(step) ? [{ step, stepClass: classOf(step), heldFor: dependents.get(step) }] : [];
	});
};
