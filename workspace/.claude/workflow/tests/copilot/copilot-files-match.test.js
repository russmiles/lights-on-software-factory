import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { describe, expect, test } from '@jest/globals';

import { answerOf } from '../../bin/generate-copilot.js';

const PROJECT_DIR = resolve(import.meta.dirname, '..', '..', '..', '..');

describe('the Copilot CLI files of this project', () => {
	test('are exactly what their Claude Code sources generate', () => {
		expect(answerOf({ given: ['--check'], root: PROJECT_DIR })).toEqual({ out: '3 Copilot CLI files agree with their sources', error: '', status: 0 });
	});

	test('hold one agent for each Claude Code agent and no other', () => {
		expect(readdirSync(join(PROJECT_DIR, '.github', 'agents')).toSorted())
			.toEqual(readdirSync(join(PROJECT_DIR, '.claude', 'agents')).filter((file) => file.endsWith('.md')).map((file) => file.replace(/\.md$/u, '.agent.md')).toSorted());
	});
});

describe('bin/generate-copilot.js', () => {
	const projectOf = () => {
		const root = mkdtempSync(join(tmpdir(), 'generate-copilot-'));

		mkdirSync(join(root, '.claude', 'agents'), { recursive: true });
		writeFileSync(join(root, '.claude', 'agents', 'role.md'), '---\nname: role\ntools: Bash\n---\n\nYou do one thing.\n');
		return root;
	};

	test('writes each agent and names what it wrote', () => {
		const root = projectOf();

		expect(answerOf({ given: [], root })).toEqual({ out: join('.github', 'agents', 'role.agent.md'), error: '', status: 0 });
		expect(answerOf({ given: ['--check'], root }).status).toBe(0);
	});

	test('names each file that differs from its source, with --check, and writes nothing', () => {
		const root = projectOf();

		answerOf({ given: [], root });
		writeFileSync(join(root, '.claude', 'agents', 'role.md'), '---\nname: role\n---\n\nYou do two things.\n');
		expect(answerOf({ given: ['--check'], root })).toEqual({
			out: '',
			error: `${join('.github', 'agents', 'role.agent.md')} differs from what its source generates; run generate-copilot.js`,
			status: 1
		});
	});

	test('refuses an argument it does not know', () => {
		expect(answerOf({ given: ['--force'], root: projectOf() }).status).toBe(1);
	});
});
