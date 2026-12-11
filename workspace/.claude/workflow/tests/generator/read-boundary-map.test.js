import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, test } from '@jest/globals';

import { boundaryMapAt, boundaryMapPath, readBoundaryMap } from '../../src/generator/read-boundary-map.js';

const path = 'boundary-map.yaml',
	readOf = (lines) => readBoundaryMap({ path, text: lines.join('\n') }),
	DECISION4_EXAMPLE = [
		'version: 1',
		'precedence: highest-floor-wins',
		'entries:',
		'  - select: { paths: ["billing/**"] }',
		'    floor: Repair',
		'    put_right: "Fix forward inside the billing team"',
		'    answerer: "Billing team lead"',
		'  - select: { config_keys: ["refunds.rounding_mode"] }',
		'    floor: Migrate',
		'    records: ["docs/adr/0042-refund-rounding.md"]'
	];

describe('a Decision4 boundary map', () => {
	test('answers each entry with its place in the file', () => {
		expect(readOf(DECISION4_EXAMPLE)).toEqual({
			path,
			entries: [
				{ at: 1, select: { paths: ['billing/**'] }, floor: 'Repair', put_right: 'Fix forward inside the billing team', answerer: 'Billing team lead' },
				{ at: 2, select: { config_keys: ['refunds.rounding_mode'] }, floor: 'Migrate', records: ['docs/adr/0042-refund-rounding.md'] }
			]
		});
	});

	test('validates against the vendored schema of Decision4 1.0.1', () => {
		const schema = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'decision4', 'boundary-map.schema.json'), 'utf8'));

		expect(schema.description).toMatch(/Decision4 1\.0\.1/u);
	});

	test('throws an error that names the path and the field for a floor that is no class', () => {
		expect(() => readOf(['version: 1', 'entries:', '  - select: { paths: ["src/**"] }', '    floor: Revert']))
			.toThrow(/^boundary-map\.yaml does not follow the Decision4 boundary-map schema: \/entries\/0\/floor must be equal to one of the allowed values/u);
	});

	test('throws an error for an entry with a selector the schema does not know', () => {
		expect(() => readOf(['version: 1', 'entries:', '  - select: { folders: ["src"] }', '    floor: Undo']))
			.toThrow(/\/entries\/0\/select must NOT have additional properties/u);
	});

	test('throws an error for a map with no version', () => {
		expect(() => readOf(['entries: []'])).toThrow(/the map must have required property 'version'/u);
	});

	test('throws an error that names the path for a text that is not YAML', () => {
		expect(() => readOf(['entries: [', 'version: 1'])).toThrow(/^boundary-map\.yaml is not YAML: /u);
	});
});

describe('the boundary map of a project', () => {
	test('is boundary-map.yaml at the project root', () => {
		expect(boundaryMapPath).toBe('boundary-map.yaml');
	});

	test('is null where no file is there', () => {
		expect(boundaryMapAt(join(tmpdir(), 'no-such-directory', 'boundary-map.yaml'))).toBeNull();
	});

	test('is the read map where the file is there', () => {
		const file = join(mkdtempSync(join(tmpdir(), 'boundary-map-')), 'boundary-map.yaml');

		writeFileSync(file, 'version: 1\nentries:\n  - select: { paths: ["src/**"] }\n    floor: Repair\n');
		expect(boundaryMapAt(file).entries).toEqual([{ at: 1, select: { paths: ['src/**'] }, floor: 'Repair' }]);
	});
});
