import { describe, expect, test } from '@jest/globals';

import { copilotSkillOf } from '../../src/copilot/copilot-skill-of.js';

const skillOf = ({ header = ['description: Runs a plan'], body = 'Run $ARGUMENTS.\n' } = {}) =>
	copilotSkillOf({ name: 'execute', text: ['---', ...header, '---', '', body].join('\n'), source: '.claude/commands/execute.md' });

describe('the Copilot CLI skill of a Claude Code command', () => {
	test('is named after the command and carries its description, quoted', () => {
		expect(skillOf().split('\n').slice(0, 4)).toEqual(['---', 'name: execute', 'description: "Runs a plan"', '---']);
	});

	test('names the argument of the command in its description', () => {
		expect(skillOf({ header: ['description: Runs a plan', 'argument-hint: <plan path or name>'] })).toContain('description: "Runs a plan (argument: <plan path or name>)"');
	});

	test('keeps the body word for word, $ARGUMENTS included', () => {
		expect(skillOf().endsWith('Run $ARGUMENTS.\n')).toBe(true);
	});

	test('names the source it was generated from', () => {
		expect(skillOf()).toContain('<!-- Generated from .claude/commands/execute.md by .claude/workflow/bin/generate-copilot.js. Edit the source and run it again. -->');
	});

	test('states no section of differences for a command that holds none', () => {
		expect(skillOf()).not.toContain('## Under Copilot CLI');
	});

	test('names ask_user where the command asks with AskUserQuestion', () => {
		expect(skillOf({ body: 'Ask with AskUserQuestion.\n' })).toMatch(/## Under Copilot CLI\n\n- Where this text says AskUserQuestion, ask with the `ask_user` tool/u);
	});

	test('names the Copilot runner where the command runs the Workflow tool', () => {
		expect(skillOf({ body: 'Pass the path to the Workflow tool.\n' })).toContain('generate-workflow.js --runner copilot');
	});

	test('names what stands in for /loop', () => {
		expect(skillOf({ body: 'The mechanism is `/loop 10m`.\n' })).toContain('Copilot CLI has no `/loop`');
	});
});
