import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, test } from '@jest/globals';

import { answerOf } from '../../bin/copilot-hook.js';

const BIN_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'bin'),
	PROJECT_DIR = resolve(BIN_DIR, '..', '..', '..'),
	shellInput = (command) => JSON.stringify({ sessionId: 's1', cwd: PROJECT_DIR, toolName: 'bash', toolArgs: { command } }),
	decisionOf = async ({ command, env = {} }) => JSON.parse((await answerOf({ kind: 'pre', input: shellInput(command), env })).out),
	spawned = ({ bin, input, env }) => spawnSync(process.execPath, [join(BIN_DIR, bin)], {
		input,
		encoding: 'utf8',
		env: { PATH: process.env.PATH, NODE_OPTIONS: process.env.NODE_OPTIONS, ...env }
	});

describe('bin/copilot-hook.js, the Copilot CLI entry of the factory hooks', () => {
	test('answers the regulator decision in the shape of Copilot CLI', async () => {
		expect(await decisionOf({ command: 'git status' })).toEqual({ permissionDecision: 'allow', permissionDecisionReason: '' });
	});

	test('applies the worker rules to the process the runner started as a worker', async () => {
		expect((await decisionOf({ command: 'git commit -m x' })).permissionDecision).toBe('ask');
		expect(await decisionOf({ command: 'git commit -m x', env: { FACTORY_ROLE: 'workflow-worker' } }))
			.toMatchObject({ permissionDecision: 'deny', permissionDecisionReason: expect.stringMatching(/git status/u) });
	});

	test('answers nothing after an edit of a file the lint hook does not lint', async () => {
		expect(await answerOf({ kind: 'post', input: JSON.stringify({ toolName: 'edit', toolArgs: { path: join(PROJECT_DIR, 'README.md') } }), env: {} }))
			.toEqual({ out: '', status: 0 });
	});

	test('refuses an event name other than pre or post', async () => {
		expect((await answerOf({ kind: 'later', input: '{}', env: {} })).status).toBe(1);
	});

	test('refuses input that is not JSON', async () => {
		expect(await answerOf({ kind: 'pre', input: 'x', env: {} })).toEqual({ error: 'copilot-hook: invalid JSON on stdin', status: 1 });
	});

	test('prints the deny on stdout and exits zero when run as a process', () => {
		const run = spawnSync(process.execPath, [join(BIN_DIR, 'copilot-hook.js'), 'pre'], {
			input: shellInput('git commit -m x'),
			encoding: 'utf8',
			env: { PATH: process.env.PATH, NODE_OPTIONS: process.env.NODE_OPTIONS, COPILOT_CLI: '1', FACTORY_ROLE: 'workflow-worker' }
		});

		expect(run.status).toBe(0);
		expect(JSON.parse(run.stdout).permissionDecision).toBe('deny');
	});
});

describe('the Claude Code hook entries, when Copilot CLI replays them', () => {
	const replay = JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'git commit -m x' }, agent_type: 'workflow-worker' }),
		fromClaude = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git commit -m x' }, agent_type: 'workflow-worker', transcript_path: '/t.jsonl' });

	test('the regulator answers nothing to a replay, so Copilot runs it once, from its own hook file', () => {
		expect(spawned({ bin: 'regulate.js', input: replay, env: { COPILOT_CLI: '1' } })).toMatchObject({ status: 0, stdout: '' });
	});

	test('the regulator still decides for Claude Code under Copilot CLI', () => {
		expect(JSON.parse(spawned({ bin: 'regulate.js', input: fromClaude, env: { COPILOT_CLI: '1' } }).stdout).hookSpecificOutput.permissionDecision).toBe('deny');
	});

	test('the regulator still decides outside Copilot CLI, as before', () => {
		expect(JSON.parse(spawned({ bin: 'regulate.js', input: replay, env: {} }).stdout).hookSpecificOutput.permissionDecision).toBe('deny');
	});

	test('the lint hook answers nothing to a replay', () => {
		expect(spawned({
			bin: 'lint-edited-file.js',
			input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path: join(PROJECT_DIR, 'src', 'x.js') } }),
			env: { COPILOT_CLI: '1' }
		})).toMatchObject({ status: 0, stdout: '' });
	});
});
