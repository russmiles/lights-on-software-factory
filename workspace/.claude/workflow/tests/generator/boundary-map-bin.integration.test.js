import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, test } from '@jest/globals';

const BIN = join(import.meta.dirname, '..', '..', 'bin'),
	stepLinesOf = ({ step, stepClass, files }) => [
		`#### Step ${step}: a step of the plan`,
		'',
		`**Class**: \`${stepClass}\``,
		'',
		'**Files to create**: `none`',
		'',
		'**Files to modify**:',
		'',
		...files.map((file, index) => `${index + 1}. \`${file}\``),
		'',
		'**Files to delete**: `none`',
		''
	],
	projectWith = ({ stepClass, map }) => {
		const directory = mkdtempSync(join(tmpdir(), 'boundary-map-bin-'));

		mkdirSync(join(directory, 'plans'));
		writeFileSync(join(directory, 'plans', 'a-plan.md'), ['## Implementation Plan', '', ...stepLinesOf({ step: '1.1', stepClass, files: ['src/format-greeting.js', 'tests/format-greeting.test.js'] })].join('\n'));
		if (map !== undefined) {
			writeFileSync(join(directory, 'boundary-map.yaml'), map);
		}
		return directory;
	},
	runOf = ({ bin, directory, given = ['plans/a-plan.md'] }) =>
		spawnSync(process.execPath, [join(BIN, bin), ...given], { cwd: directory, encoding: 'utf8', env: { ...process.env, CLAUDE_TRANSIENT_DIR: join(directory, 'transient') } }),
	MAP = [
		'version: 1',
		'entries:',
		'  - select: { paths: ["src/format-*.js"] }',
		'    floor: Migrate',
		'  - select: { config_keys: ["greeting.locale"] }',
		'    floor: Repair'
	].join('\n');

describe('the boundary map at the project root, read by the entries that check a plan', () => {
	test('validate-plan answers the floor fault of a step below its floor, and the notes', () => {
		const answer = runOf({ bin: 'validate-plan.js', directory: projectWith({ stepClass: 'Undo', map: MAP }) });

		expect(answer.status).toBe(1);
		expect(answer.stderr).toBe('plans/a-plan.md step 1.1: this step is class "Undo", and boundary-map.yaml entry 1 (paths "src/format-*.js") floors the file "src/format-greeting.js" at "Migrate"; raise the class, or change the map on the record\n');
		expect(answer.stdout).toBe([
			'boundary-map.yaml entry 2: the selector "config_keys" is not read by the factory, so this entry sets no floor here',
			'map gap: step 1.1 writes "tests/format-greeting.test.js", which no entry of boundary-map.yaml covers',
			''
		].join('\n'));
	});

	test('validate-plan logs the notes and finds no fault for a step at its floor', () => {
		const answer = runOf({ bin: 'validate-plan.js', directory: projectWith({ stepClass: 'Migrate', map: MAP }) });

		expect(answer.status).toBe(0);
		expect(answer.stdout.trim().split('\n').at(-1)).toBe('plans/a-plan.md: no fault');
	});

	test('validate-plan answers as before for a project with no map', () => {
		expect(runOf({ bin: 'validate-plan.js', directory: projectWith({ stepClass: 'Undo' }) }))
			.toMatchObject({ status: 0, stdout: 'plans/a-plan.md: no fault\n', stderr: '' });
	});

	test('validate-plan names the fault of a map the schema refuses', () => {
		const answer = runOf({ bin: 'validate-plan.js', directory: projectWith({ stepClass: 'Undo', map: 'version: 2\nentries: []\n' }) });

		expect(answer.status).toBe(1);
		expect(answer.stderr).toMatch(/^boundary-map\.yaml does not follow the Decision4 boundary-map schema: \/version must be equal to constant/u);
	});

	test('write-sidecar and generate-workflow refuse a step below its floor', () => {
		const directory = projectWith({ stepClass: 'Repair', map: MAP });

		expect(runOf({ bin: 'write-sidecar.js', directory }).stderr).toMatch(/this step is class "Repair", and boundary-map\.yaml entry 1/u);
		expect(runOf({ bin: 'generate-workflow.js', directory }).stderr).toMatch(/this step is class "Repair", and boundary-map\.yaml entry 1/u);
	});
});
