import { isDecisionClass, rankOfClass } from './decision-classes.js';
import { floorOfPath } from './floor-of-path.js';
import { isMarker } from './marker-use-faults.js';
import { readStepClass } from './read-step-class.js';
import { readStepFiles } from './read-step-files.js';

const writesOf = (body) => {
		const answer = readStepFiles(body);

		return 'absentHeadings' in answer ? [] : answer.files;
	},
	highestOf = (floors) => floors.reduce((highest, one) =>
		highest === null || rankOfClass(one.entry.floor) > rankOfClass(highest.entry.floor) ? one : highest, null),
	selectorTextOf = (entry) => entry.select.paths.map((glob) => `"${glob}"`).join(', ');

/**
 * The faults of the steps whose class is below the floor of a file they may
 * write.
 *
 * A step may write the union of its three write lists. Each path takes its
 * floor from the boundary map (`floor-of-path.js`), and the step is a fault
 * where its class ranks below the highest of those floors: Decision4 lets no
 * class fall below the floor of its ground, except by a recorded change of the
 * map. The fault names the file, the floor and the entry of the map that set
 * it, so a person either raises the class or changes the map on the record.
 *
 * A marker under `transientDir` is no ground of the project and takes no floor.
 * A step with no valid class gives no fault here, because the class check
 * already names it, and a plan with no map gives none at all.
 */
export const boundaryFloorFaults = ({ steps, boundaryMap, transientDir }) => {
	if (boundaryMap === null || boundaryMap === undefined) {
		return [];
	}
	return steps.flatMap(({ step, body }) => {
		const stated = readStepClass(body),
			[stepClass = ''] = stated,
			floors = writesOf(body)
				.filter((path) => !isMarker({ path, transientDir }))
				.flatMap((path) => {
					const entry = floorOfPath({ path, entries: boundaryMap.entries });

					return entry === null ? [] : [{ path, entry }];
				}),
			highest = highestOf(floors);

		if (stated.length !== 1 || !isDecisionClass(stepClass) || highest === null || rankOfClass(stepClass) >= rankOfClass(highest.entry.floor)) {
			return [];
		}
		return [{
			step,
			fault: `this step is class "${stepClass}", and ${boundaryMap.path} entry ${highest.entry.at} (paths ${selectorTextOf(highest.entry)}) floors the file "${highest.path}" at "${highest.entry.floor}"; raise the class, or change the map on the record`
		}];
	});
};
