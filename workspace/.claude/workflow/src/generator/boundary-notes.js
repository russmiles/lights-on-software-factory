import { floorOfPath, isReadByFactory } from './floor-of-path.js';
import { isMarker } from './marker-use-faults.js';
import { readStepFiles } from './read-step-files.js';

const writesOf = (body) => {
		const answer = readStepFiles(body);

		return 'absentHeadings' in answer ? [] : answer.files;
	},
	unreadKindsOf = (entry) => Object.keys(entry.select).filter((kind) => kind !== 'paths'),
	unreadLineOf = ({ path, entry }) => {
		const kinds = unreadKindsOf(entry),
			named = kinds.map((kind) => `"${kind}"`).join(', ');

		return `${path} entry ${entry.at}: ${kinds.length > 1 ? `the selectors ${named} are` : `the selector ${named} is`} not read by the factory, so this entry sets no floor here`;
	},
	unreadLinesOf = (boundaryMap) => boundaryMap.entries
		.filter((entry) => !isReadByFactory(entry))
		.map((entry) => unreadLineOf({ path: boundaryMap.path, entry })),
	gapLinesOf = ({ steps, boundaryMap, transientDir }) => steps.flatMap(({ step, body }) => writesOf(body)
		.filter((path) => !isMarker({ path, transientDir }) && floorOfPath({ path, entries: boundaryMap.entries }) === null)
		.map((path) => `map gap: step ${step} writes "${path}", which no entry of ${boundaryMap.path} covers`));

/**
 * The lines a plan check logs about the boundary map, which are no fault.
 *
 * A path that no entry covers is a map gap: Decision4 asks that it be logged
 * when met, so the person who curates the map can close it. An entry that
 * states a selector the factory does not read (anything but `paths`) is named,
 * never silently ignored, because a reader would otherwise think its floor
 * holds. A project with no map logs nothing: it has not opted into floors, and
 * its output stays as it was.
 */
export const boundaryNotes = ({ steps, boundaryMap, transientDir }) => boundaryMap === null || boundaryMap === undefined
	? []
	: [...unreadLinesOf(boundaryMap), ...gapLinesOf({ steps, boundaryMap, transientDir })];
