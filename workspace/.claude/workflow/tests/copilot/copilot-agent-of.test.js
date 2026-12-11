import { describe, expect, test } from '@jest/globals';

import { copilotAgentOf } from '../../src/copilot/copilot-agent-of.js';

const definitionOf = ({ header, body = 'You do one thing.\n' }) => ['---', ...header, '---', '', body].join('\n'),
	agentOf = (options) => copilotAgentOf({ text: definitionOf(options), source: '.claude/agents/role.md' }),
	headerOf = (text) => text.split('\n---\n')[0];

describe('the Copilot CLI agent of a Claude Code agent definition', () => {
	test('carries the name and the description, maps the tools and the effort, and leaves out the rest', () => {
		expect(headerOf(agentOf({ header: ['name: role', 'description: Does one thing.', 'tools: Bash, Read, Edit, Write, Grep, Glob', 'effort: high', 'permissionMode: acceptEdits'] })))
			.toBe(['---', 'name: role', 'description: Does one thing.', 'tools: [shell, read, edit, search]', 'reasoning-effort: high'].join('\n'));
	});

	test('keeps a tool it cannot map by its own name', () => {
		expect(agentOf({ header: ['name: role', 'tools: Bash, WebFetch'] })).toMatch(/^tools: \[shell, WebFetch\]$/mu);
	});

	test('states no tools line where the definition allows every tool', () => {
		expect(agentOf({ header: ['name: role'] })).not.toMatch(/^tools:/mu);
	});

	test('keeps the body word for word, after the section of what differs', () => {
		const text = agentOf({ header: ['name: role'], body: '# The role\n\nYou do `one` thing.\n' });

		expect(text.endsWith('# The role\n\nYou do `one` thing.\n')).toBe(true);
		expect(text.indexOf('## Under Copilot CLI')).toBeLessThan(text.indexOf('# The role'));
	});

	test('names the source it was generated from', () => {
		expect(agentOf({ header: ['name: role'] })).toMatch('<!-- Generated from .claude/agents/role.md by .claude/workflow/bin/generate-copilot.js. Edit the source and run it again. -->');
	});

	test('names the permission mode that does not carry over', () => {
		expect(agentOf({ header: ['name: role', 'permissionMode: acceptEdits'] })).toMatch(/`permissionMode: acceptEdits`\. Copilot CLI has no such field/u);
	});

	test('names the shell timeout that does not carry over, only where the body sets one', () => {
		expect(agentOf({ header: ['name: role'], body: 'Give the Bash call the maximum timeout, `1800000`.\n' })).toMatch(/takes no timeout in milliseconds/u);
		expect(agentOf({ header: ['name: role'] })).not.toMatch(/takes no timeout/u);
	});

	test('names the ranged read that does not carry over', () => {
		expect(agentOf({ header: ['name: role'], body: 'Read only the part you need (`Read` with\n`offset` and `limit`).\n' })).toMatch(/the `view` tool with a `view_range`/u);
	});

	test('tells every role how the runner takes its answer', () => {
		expect(agentOf({ header: ['name: role'] })).toMatch(/The runner asks for it as one JSON object/u);
	});

	test('refuses a definition with no frontmatter', () => {
		expect(() => copilotAgentOf({ text: 'You do one thing.\n', source: '.claude/agents/role.md' })).toThrow('.claude/agents/role.md states no frontmatter');
	});
});
