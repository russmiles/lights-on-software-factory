import { describe, expect, test } from '@jest/globals';

import { boundaryNotes } from '../../src/generator/boundary-notes.js';

const stepOf = ({ step, files }) => ({
		step,
		body: ['**Class**: `Undo`', '**Files to create**: `none`', '**Files to modify**:', '', ...files.map((file, index) => `${index + 1}. \`${file}\``), '', '**Files to delete**: `none`'].join('\n')
	}),
	notesOf = ({ steps, entries }) => boundaryNotes({ steps, boundaryMap: { path: 'boundary-map.yaml', entries }, transientDir: '/tmp/claude-transient' });

describe('the lines a plan logs about its boundary map', () => {
	test('logs a map gap for each written path no entry covers', () => {
		expect(notesOf({
			steps: [stepOf({ step: '1.1', files: ['src/a.js', 'tests/a.test.js'] })],
			entries: [{ at: 1, select: { paths: ['src/**'] }, floor: 'Repair' }]
		})).toEqual(['map gap: step 1.1 writes "tests/a.test.js", which no entry of boundary-map.yaml covers']);
	});

	test('names each entry with a selector the factory does not read, before the gaps', () => {
		expect(notesOf({
			steps: [stepOf({ step: '1.1', files: ['src/a.js'] })],
			entries: [
				{ at: 1, select: { config_keys: ['refunds.rounding_mode'] }, floor: 'Migrate' },
				{ at: 2, select: { credentials: ['prod-db-write'], environments: ['production'] }, floor: 'Answer' }
			]
		})).toEqual([
			'boundary-map.yaml entry 1: the selector "config_keys" is not read by the factory, so this entry sets no floor here',
			'boundary-map.yaml entry 2: the selectors "credentials", "environments" are not read by the factory, so this entry sets no floor here',
			'map gap: step 1.1 writes "src/a.js", which no entry of boundary-map.yaml covers'
		]);
	});

	test('logs no gap for a marker', () => {
		expect(notesOf({ steps: [stepOf({ step: '1.1', files: ['/tmp/claude-transient/p/m.json'] })], entries: [] })).toEqual([]);
	});

	test('logs nothing for a project with no map', () => {
		expect(boundaryNotes({ steps: [stepOf({ step: '1.1', files: ['src/a.js'] })], boundaryMap: null, transientDir: '' })).toEqual([]);
	});
});
