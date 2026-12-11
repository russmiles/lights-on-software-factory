const SPECIAL = /[.+^${}()|[\]\\]/gu,
	patternOf = (glob) => glob
		.split(/(\*\*\/|\*\*|\*|\?)/u)
		.map((part) => {
			if (part === '**/') {
				return '(?:.*/)?';
			}
			if (part === '**') {
				return '.*';
			}
			if (part === '*') {
				return '[^/]*';
			}
			return part === '?' ? '[^/]' : part.replace(SPECIAL, '\\$&');
		})
		.join('');

/**
 * Whether one path matches one glob of a boundary map's `paths` selector.
 *
 * A glob matches the whole path, relative to the project root. `*` and `?`
 * stay inside one directory, `**` crosses directories, and `**`/ also matches
 * no directory at all, so `src/**` and `src/**`/`*.js` both match `src/a.js`. A
 * leading `./` of either side is not part of the path.
 */
export const globMatches = ({ glob, path }) =>
	new RegExp(`^${patternOf(glob.replace(/^\.\//u, ''))}$`, 'u').test(path.replace(/^\.\//u, ''));
