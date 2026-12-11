import { describe, expect, test } from '@jest/globals';

import { isCopilotReplay } from '../../src/copilot/is-copilot-replay.js';

describe('a Copilot CLI replay of a Claude Code hook', () => {
	test('is an event with no transcript path under Copilot CLI', () => {
		expect(isCopilotReplay({ event: { tool_name: 'Bash' }, env: { COPILOT_CLI: '1' } })).toBe(true);
	});

	test('is not an event from Claude Code, which states its transcript path, even under Copilot CLI', () => {
		expect(isCopilotReplay({ event: { tool_name: 'Bash', transcript_path: '/t.jsonl' }, env: { COPILOT_CLI: '1' } })).toBe(false);
	});

	test('is not an event outside Copilot CLI', () => {
		expect(isCopilotReplay({ event: { tool_name: 'Bash' }, env: {} })).toBe(false);
	});

	test('is a replay for an event that is not an object, under Copilot CLI', () => {
		expect(isCopilotReplay({ event: null, env: { COPILOT_CLI: '1' } })).toBe(true);
	});
});
