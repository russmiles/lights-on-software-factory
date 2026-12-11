import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, test } from '@jest/globals';

const BIN = join(import.meta.dirname, '..', '..', 'bin'),
	stepLinesOf = ({ step, stepClass, file, used }) => [
		`#### Step ${step}: step ${step} of the plan`,
		'',
		`**Class**: \`${stepClass}\``,
		'',
		`**Files to create**: \`${file}\``,
		'',
		'**Files to modify**: `none`',
		'',
		'**Files to delete**: `none`',
		'',
		...used === undefined ? [] : [`**Files used**: \`${used}\``, ''],
		'---',
		''
	],
	projectWith = (ceilingLines = []) => {
		const directory = mkdtempSync(join(tmpdir(), 'ceiling-bin-'));

		mkdirSync(join(directory, 'plans'));
		writeFileSync(join(directory, 'plans', 'a-plan.md'), [
			'## Implementation Plan',
			'',
			...ceilingLines,
			'',
			'### Phase 1: the work',
			'',
			...stepLinesOf({ step: '1.1', stepClass: 'Undo', file: 'src/a.js' }),
			...stepLinesOf({ step: '1.2', stepClass: 'Migrate', file: 'src/b.js' }),
			...stepLinesOf({ step: '1.3', stepClass: 'Undo', file: 'src/c.js', used: 'src/b.js' })
		].join('\n'));
		return directory;
	},
	runOf = ({ bin, directory, given = ['plans/a-plan.md'] }) =>
		spawnSync(process.execPath, [join(BIN, bin), ...given], { cwd: directory, encoding: 'utf8', env: { ...process.env, CLAUDE_TRANSIENT_DIR: join(directory, 'transient') } }),
	fileOf = ({ directory, name }) => readFileSync(join(directory, 'plans', name), 'utf8');

describe('a plan with a step above the ceiling, through the entries', () => {
	const directory = projectWith(),
		generated = runOf({ bin: 'generate-workflow.js', directory });

	test('generates the script and sends only the steps at or under the ceiling', () => {
		expect(generated.status).toBe(0);
		expect(JSON.parse(fileOf({ directory, name: 'a-plan.groups.json' }))).toEqual([{ name: 'A', steps: ['1.1'] }]);
	});

	test('writes the handback of the held step and the step that waits for it', () => {
		const handback = fileOf({ directory, name: 'a-plan.handback.md' });

		expect(handback).toContain('## Step 1.2: step 1.2 of the plan');
		expect(handback).toContain('## Step 1.3: step 1.3 of the plan');
		expect(handback).toContain('**Held because**: it waits for step 1.2, which is held.');
	});

	test('show-progress lists the held steps apart, and the next run sends only the step under the ceiling', () => {
		const shown = runOf({ bin: 'show-progress.js', directory }).stdout;

		expect(shown).toContain('0 of 3 steps complete, 2 held for a person');
		expect(shown).toContain('Held for a person, not failed (handback: plans/a-plan.handback.md):\n- 1.2: class Migrate, above the ceiling of the run\n- 1.3: class Undo, waits for 1.2, which is held');
		expect(shown).toContain('The next run sends: 1.1');
	});
});

describe('a plan that raises its ceiling, with its reason', () => {
	test('sends every step and writes no handback', () => {
		const directory = projectWith(['**Ceiling**: `Migrate` — both owners watch this run']);

		expect(runOf({ bin: 'generate-workflow.js', directory }).status).toBe(0);
		expect(JSON.parse(fileOf({ directory, name: 'a-plan.groups.json' }))[0].steps).toEqual(['1.1', '1.2', '1.3']);
		expect(existsSync(join(directory, 'plans', 'a-plan.handback.md'))).toBe(false);
	});

	test('is refused where the raised ceiling states no reason', () => {
		const answer = runOf({ bin: 'validate-plan.js', directory: projectWith(['**Ceiling**: `Migrate`']) });

		expect(answer.status).toBe(1);
		expect(answer.stderr).toContain('plans/a-plan.md: the plan raises the ceiling to "Migrate" and states no reason');
	});
});
