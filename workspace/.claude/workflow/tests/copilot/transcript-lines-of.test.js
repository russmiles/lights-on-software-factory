import { describe, expect, test } from '@jest/globals';

import { transcriptLinesOf } from '../../src/copilot/transcript-lines-of.js';

const EVENTS = [
	{ type: 'session.start', timestamp: '2026-12-11T10:00:00.000Z', data: {} },
	{ type: 'user.message', timestamp: '2026-12-11T10:00:01.000Z', data: { content: 'Source: 1.1 of plans/a.md' } },
	{ type: 'assistant.message', timestamp: '2026-12-11T10:00:02.000Z', data: { messageId: 'm1', requestId: 'r1', content: '', outputTokens: 5, toolRequests: [{ toolCallId: 't1', name: 'bash', arguments: { command: 'ls' } }] } },
	{ type: 'tool.execution_complete', timestamp: '2026-12-11T10:00:03.000Z', data: { toolCallId: 't1', success: false } },
	{ type: 'assistant.message', timestamp: '2026-12-11T10:00:04.000Z', data: { messageId: 'm2', requestId: 'r2', content: '{}', outputTokens: 7 } }
];

describe('the transcript lines of a Copilot CLI session', () => {
	const lines = transcriptLinesOf({ events: EVENTS, agentId: 'a1', cacheReadTokens: 900 });

	test('keeps the prompt, each assistant message and each tool result, with its timestamp, and nothing else', () => {
		expect(lines.map((line) => [line.type, line.timestamp])).toEqual([
			['user', '2026-12-11T10:00:01.000Z'],
			['assistant', '2026-12-11T10:00:02.000Z'],
			['user', '2026-12-11T10:00:03.000Z'],
			['assistant', '2026-12-11T10:00:04.000Z']
		]);
	});

	test('writes the prompt as text, so the role reads off the head of the transcript', () => {
		expect(lines[0].message.content).toBe('Source: 1.1 of plans/a.md');
	});

	test('writes each tool request as a tool_use block and each result as a tool_result', () => {
		expect([lines[1].message.content, lines[2].message.content]).toEqual([
			[{ type: 'tool_use', id: 't1', name: 'bash', input: { command: 'ls' } }],
			[{ type: 'tool_result', tool_use_id: 't1', is_error: true }]
		]);
	});

	test('carries the output tokens of each message, and the cache reads of the session on the last', () => {
		expect(lines.filter((line) => line.type === 'assistant').map((line) => line.message.usage)).toEqual([
			{ output_tokens: 5, cache_read_input_tokens: 0 },
			{ output_tokens: 7, cache_read_input_tokens: 900 }
		]);
	});
});
