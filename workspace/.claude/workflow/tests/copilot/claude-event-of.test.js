import { describe, expect, test } from '@jest/globals';

import { claudeEventOf } from '../../src/copilot/claude-event-of.js';

const shellEvent = { sessionId: 's1', cwd: '/w', toolName: 'bash', toolArgs: { command: 'git status', description: 'Status' } };

describe('the Claude Code event of a Copilot CLI tool hook', () => {
	test('names the shell tool Bash and keeps its command', () => {
		expect(claudeEventOf({ event: shellEvent, env: {} })).toEqual({
			session_id: 's1',
			cwd: '/w',
			tool_name: 'Bash',
			tool_input: { command: 'git status', description: 'Status' }
		});
	});

	test('names an edit Edit and its path file_path', () => {
		expect(claudeEventOf({ event: { toolName: 'edit', toolArgs: { path: '/w/src/a.js', old_str: 'a', new_str: 'b' } }, env: {} }))
			.toMatchObject({ tool_name: 'Edit', tool_input: { file_path: '/w/src/a.js', old_str: 'a', new_str: 'b' } });
	});

	test('names a created file Write and its path file_path', () => {
		expect(claudeEventOf({ event: { toolName: 'create', toolArgs: { path: '/w/src/b.js', file_text: 'x' } }, env: {} }))
			.toMatchObject({ tool_name: 'Write', tool_input: { file_path: '/w/src/b.js', file_text: 'x' } });
	});

	test('keeps the name of any other tool', () => {
		expect(claudeEventOf({ event: { toolName: 'view', toolArgs: { path: '/w/a' } }, env: {} }).tool_name).toBe('view');
	});

	test('takes the role from FACTORY_ROLE for an agent the runner started', () => {
		expect(claudeEventOf({ event: shellEvent, env: { FACTORY_ROLE: 'workflow-worker' } }).agent_type).toBe('workflow-worker');
	});

	test('takes the role of a subagent from Copilot, over FACTORY_ROLE', () => {
		expect(claudeEventOf({ event: { ...shellEvent, agentType: 'workflow-gate' }, env: { FACTORY_ROLE: 'workflow-worker' } }).agent_type)
			.toBe('workflow-gate');
	});

	test('states no role where neither Copilot nor the runner names one', () => {
		expect(claudeEventOf({ event: shellEvent, env: { FACTORY_ROLE: '' } })).not.toHaveProperty('agent_type');
	});

	test('answers an empty tool input for a tool with no arguments', () => {
		expect(claudeEventOf({ event: { toolName: 'bash' }, env: {} }).tool_input).toEqual({});
	});
});
