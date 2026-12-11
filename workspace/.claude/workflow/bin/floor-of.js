import { floorOfPath } from '../src/generator/floor-of-path.js';
import { boundaryMapAt, boundaryMapPath } from '../src/generator/read-boundary-map.js';
import { streamsOf } from '../src/generator/streams-of.js';

const USAGE = 'floor-of: name the files to read, for example: node .claude/workflow/bin/floor-of.js src/a.js src/b.js',
	messageOf = (thrown) => thrown instanceof Error ? thrown.message : String(thrown),
	lineOf = ({ path, boundaryMap }) => {
		const entry = floorOfPath({ path, entries: boundaryMap.entries });

		return entry === null
			? `${path}: no entry floors it`
			: `${path}: ${entry.floor} (${boundaryMap.path} entry ${entry.at}, paths ${entry.select.paths.map((glob) => `"${glob}"`).join(', ')})`;
	},
	answerOf = ({ given, mapPath = boundaryMapPath }) => {
		if (given.length === 0) {
			return { out: '', error: USAGE, status: 1 };
		}
		try {
			const boundaryMap = boundaryMapAt(mapPath);

			return boundaryMap === null
				? { out: `no ${mapPath}: no file has a floor`, error: '', status: 0 }
				: { out: given.map((path) => lineOf({ path, boundaryMap })).join('\n'), error: '', status: 0 };
		} catch (thrown) {
			return { out: '', error: messageOf(thrown), status: 1 };
		}
	};

const main = () => {
	const { stdout, stderr, status } = streamsOf(answerOf({ given: process.argv.slice(2) }));

	process.stdout.write(stdout);
	process.stderr.write(stderr);
	process.exit(status);
};

if (import.meta.url === `file://${process.argv[1]}`) {
	main();
}

export { answerOf };
