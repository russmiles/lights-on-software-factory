import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, test } from '@jest/globals';

import { makeAgent } from '../../src/copilot/make-agent.js';

const SCHEMA = { type: 'object', required: ['done'], properties: { done: { type: 'boolean' } } },
	outOf = (content) => [
		{ type: 'user.message', timestamp: '2026-12-11T10:00:00.000Z', data: { content: 'the prompt' } },
		{ type: 'assistant.message', timestamp: '2026-12-11T10:00:01.000Z', data: { content, outputTokens: 3 } },
		{ type: 'result', sessionId: 's-1' }
	].map((event) => JSON.stringify(event)).join('\n'),
	agentWith = (answers) => {
		const directory = mkdtempSync(join(tmpdir(), 'make-agent-')),
			calls = [],
			settled = [],
			agent = makeAgent({
				directory,
				env: { HOME: '/home' },
				newId: () => 'a1',
				settled: () => settled.push(true),
				launch: ({ args, env }) => {
					calls.push({ args, env });
					return Promise.resolve({ stdout: outOf(answers[calls.length - 1] ?? ''), code: 0 });
				}
			});

		return { directory, calls, settled, agent };
	},
	journalOf = (directory) => readFileSync(join(directory, 'journal.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));

describe('the agent() of a Copilot CLI run', () => {
	test('answers the object of an answer that follows the schema, and journals its start and its result', async () => {
		const made = agentWith(['{"done":true}']),
			answer = await made.agent('Do it.', { label: 'step:1.1', phase: 'Implement A', agentType: 'workflow-worker', schema: SCHEMA });

		expect(answer).toEqual({ done: true });
		expect(journalOf(made.directory)).toEqual([
			{ type: 'started', key: 'copilot:a1', agentId: 'a1', label: 'step:1.1', phase: 'Implement A' },
			{ type: 'result', key: 'copilot:a1', agentId: 'a1', result: { done: true } }
		]);
	});

	test('starts the process with the role in FACTORY_ROLE, and asks for one JSON object of the schema', async () => {
		const made = agentWith(['{"done":true}']);

		await made.agent('Do it.', { agentType: 'workflow-worker', schema: SCHEMA });
		expect(made.calls[0].env).toEqual({ HOME: '/home', FACTORY_ROLE: 'workflow-worker' });
		expect(made.calls[0].args[1]).toContain(`It follows this JSON Schema:\n\n${JSON.stringify(SCHEMA)}`);
	});

	test('writes the meta file and the transcript a Workflow agent leaves', async () => {
		const made = agentWith(['{"done":true}']);

		await made.agent('Do it.', { agentType: 'workflow-gate', schema: SCHEMA });
		expect(JSON.parse(readFileSync(join(made.directory, 'agent-a1.meta.json'), 'utf8')).agentType).toBe('workflow-gate');
		expect(readFileSync(join(made.directory, 'agent-a1.jsonl'), 'utf8').trim().split('\n')).toHaveLength(2);
	});

	test('resumes the session with the faults of an answer that breaks the schema', async () => {
		const made = agentWith(['{"done":"yes"}', '{"done":true}']),
			answer = await made.agent('Do it.', { agentType: 'workflow-worker', schema: SCHEMA });

		expect(answer).toEqual({ done: true });
		expect(made.calls[1].args.slice(made.calls[1].args.indexOf('--resume'), made.calls[1].args.indexOf('--resume') + 2)).toEqual(['--resume', 's-1']);
		expect(made.calls[1].args[1]).toContain('- answer.done is not of type boolean');
	});

	test('answers null and journals a failure after two corrections that still break it', async () => {
		const made = agentWith(['no', 'no', 'no']),
			answer = await made.agent('Do it.', { agentType: 'workflow-worker', schema: SCHEMA });

		expect([answer, made.calls.length, journalOf(made.directory).at(-1).type]).toEqual([null, 3, 'failed']);
	});

	test('records progress once, as the agent ends', async () => {
		const made = agentWith(['{"done":true}']);

		await made.agent('Do it.', { agentType: 'workflow-worker', schema: SCHEMA });
		expect(made.settled).toEqual([true]);
	});

	test('answers the text where the call states no schema', async () => {
		expect(await agentWith(['plain words']).agent('Say it.', { agentType: 'workflow-worker' })).toBe('plain words');
	});
});
