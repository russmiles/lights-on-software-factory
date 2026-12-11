import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, test } from '@jest/globals';

import { answerOf } from '../../bin/floor-of.js';

const mapAt = (text) => {
	const path = join(mkdtempSync(join(tmpdir(), 'floor-of-')), 'boundary-map.yaml');

	writeFileSync(path, text);
	return path;
};

const MAP = [
	'version: 1',
	'entries:',
	'  - select:',
	'      paths: ["src/model/**"]',
	'    floor: Migrate',
	'    put_right: Every reader moves with it',
	'    answerer: The model owner'
].join('\n');

describe('bin/floor-of.js', () => {
	test('names the floor of each file, and the entry that sets it', () => {
		const mapPath = mapAt(MAP);

		expect(answerOf({ given: ['src/model/a.js', 'src/b.js'], mapPath })).toEqual({
			out: `src/model/a.js: Migrate (${mapPath} entry 1, paths "src/model/**")\nsrc/b.js: no entry floors it`,
			error: '',
			status: 0
		});
	});

	test('says no file has a floor where there is no map', () => {
		expect(answerOf({ given: ['src/a.js'], mapPath: join(tmpdir(), 'no-such-dir', 'boundary-map.yaml') }).out).toMatch(/: no file has a floor$/u);
	});

	test('refuses a map that the schema refuses', () => {
		const answer = answerOf({ given: ['src/a.js'], mapPath: mapAt('version: 1\nentries: nope\n') });

		expect([answer.status, answer.error === '']).toEqual([1, false]);
	});

	test('states its usage where it is given no file', () => {
		expect(answerOf({ given: [] }).error).toContain('floor-of: name the files to read');
	});
});
