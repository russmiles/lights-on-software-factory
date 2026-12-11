import { rankOfClass } from './decision-classes.js';
import { globMatches } from './glob-matches.js';

/**
 * Whether the factory reads one entry of a boundary map: an entry whose only
 * selector is `paths`.
 */
export const isReadByFactory = (entry) => Object.keys(entry.select).every((kind) => kind === 'paths');

const matchesPath = ({ entry, path }) =>
		isReadByFactory(entry) && entry.select.paths.some((glob) => globMatches({ glob, path }));

/**
 * The floor of one path: the entry of the boundary map that floors it highest,
 * or `null` where no entry the factory reads covers it, which is a map gap.
 *
 * The factory reads the `paths` selector alone. An entry that also states any
 * other selector matches only where all of its selectors match, and the factory
 * cannot tell whether a step meets a config key or an environment, so it does
 * not apply that entry; `boundary-notes.js` reports it. Where several entries
 * match, the highest floor wins, as Decision4 states, and the first of them in
 * the file names it.
 */
export const floorOfPath = ({ path, entries }) => entries
	.filter((entry) => matchesPath({ entry, path }))
	.reduce((highest, entry) => highest === null || rankOfClass(entry.floor) > rankOfClass(highest.floor) ? entry : highest, null);
