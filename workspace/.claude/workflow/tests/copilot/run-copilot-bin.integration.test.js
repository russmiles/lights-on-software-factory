import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, test } from '@jest/globals';

const BIN = join(import.meta.dirname, '..', '..', 'bin'),
	FAKE = join(import.meta.dirname, 'fixtures', 'fake-copilot.mjs'),
	stepLinesOf = ({ step, file, stepClass = 'Undo' }) => [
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
		'---',
		''
	],
	projectOf = ({ secondClass = 'Undo' } = {}) => {
		const directory = mkdtempSync(join(tmpdir(), 'run-copilot-'));

		mkdirSync(join(directory, 'plans'));
		writeFileSync(join(directory, 'plans', 'a-plan.md'), [
			'## Implementation Plan',
			'',
			'### Phase 1: the first',
			'',
			...stepLinesOf({ step: '1.1', file: 'src/a.js' }),
			'### Phase 2: the second',
			'',
			...stepLinesOf({ step: '2.1', file: 'src/b.js', stepClass: secondClass })
		].join('\n'));
		writeFileSync(join(directory, 'plans', 'a-plan.plan.json'), JSON.stringify({ groups: [{ name: 'A', steps: ['1.1'] }, { name: 'B', steps: ['2.1'] }], dependencies: {}, classes: { '1.1': 'Undo', '2.1': secondClass } }));
		return directory;
	},
	envOf = (directory) => ({
		...process.env,
		CLAUDE_TRANSIENT_DIR: join(directory, 'transient'),
		COPILOT_HOME: join(directory, 'copilot-home'),
		COPILOT_GITHUB_TOKEN: 'the-token',
		FACTORY_COPILOT: FAKE,
		FAKE_LOG: join(directory, 'fake.jsonl'),
		FAKE_BREAK_FIRST_WORKER: '1',
		FAKE_BROKEN_MARK: join(directory, 'broken')
	}),
	ranOf = (given = {}) => {
		const directory = projectOf(given),
			env = envOf(directory),
			generated = spawnSync(process.execPath, [join(BIN, 'generate-workflow.js'), '--runner', 'copilot', 'plans/a-plan.md'], { cwd: directory, encoding: 'utf8', env }),
			ran = spawnSync(process.execPath, [generated.stdout.trim()], { cwd: directory, encoding: 'utf8', env, timeout: 60000 });

		return { directory, generated, ran, calls: readFileSync(env.FAKE_LOG, 'utf8').trim().split('\n').map((line) => JSON.parse(line)) };
	},
	RUN = ranOf();

describe('a two-group plan run under Copilot CLI by the generated runner', () => {
	test('generate-workflow --runner copilot writes the runner beside the plan and prints its path', () => {
		expect([RUN.generated.status, RUN.generated.stdout.trim()]).toEqual([0, 'plans/a-plan.copilot.mjs']);
	});

	test('runs each agent of the script as its own process, in order, with its role in FACTORY_ROLE', () => {
		expect(RUN.calls.map((call) => [call.agentType, call.role])).toEqual([
			['workflow-worker', 'workflow-worker'],
			['workflow-worker', 'workflow-worker'],
			['workflow-gate', 'workflow-gate'],
			['workflow-worker', 'workflow-worker'],
			['workflow-gate', 'workflow-gate'],
			['workflow-check', 'workflow-check']
		]);
	});

	test('resumes the session of an answer that breaks its schema, and takes the corrected answer', () => {
		expect(RUN.calls.slice(0, 2).map((call) => call.resumed)).toEqual([false, true]);
	});

	test('passes the token to copilot, and names the token variables to keep out of its shells', () => {
		expect([RUN.calls[0].token, RUN.calls[0].secrets]).toEqual(['the-token', ['COPILOT_GITHUB_TOKEN', 'GH_TOKEN', 'GITHUB_TOKEN']]);
	});

	test('ends completed and exits zero', () => {
		expect(RUN.ran.status).toBe(0);
	});

	test('records the progress of the run with record-progress, so show-progress reads it', () => {
		expect(RUN.ran.stdout).toContain('plans/a-plan.md — 2 of 2 steps complete');
		expect(readFileSync(join(RUN.directory, 'plans', 'a-plan.progress.jsonl'), 'utf8')).toContain('"outcome":"completed"');
	});

	test('leaves a transcript directory that measure-run reads', () => {
		expect(RUN.ran.stdout).toMatch(/TOTAL\s+[\d.]+/u);
		expect(readdirSync(join(RUN.directory, 'copilot-home', 'factory-runs'))).toHaveLength(1);
	});
});

describe('a plan with a step above the ceiling, run under Copilot CLI', () => {
	const held = ranOf({ secondClass: 'Migrate' });

	test('never sends the held step, and runs no gate for its empty group', () => {
		expect(held.calls.map((call) => call.agentType)).toEqual(['workflow-worker', 'workflow-worker', 'workflow-gate', 'workflow-check']);
	});

	test('writes the handback of the held step', () => {
		expect(readFileSync(join(held.directory, 'plans', 'a-plan.handback.md'), 'utf8')).toContain('**Held because**: its class, `Migrate`, is above the ceiling of this run, `Undo`.');
	});

	test('ends completed, with the held step listed apart and the script naming the handback', () => {
		expect(held.ran.status).toBe(0);
		expect(held.ran.stdout).toContain('1 of 2 steps complete, 1 held for a person');
		expect(held.ran.stdout).toContain('HELD for a person, above the ceiling of this run: 2.1 (Migrate). The handback is plans/a-plan.handback.md.');
	});
});
