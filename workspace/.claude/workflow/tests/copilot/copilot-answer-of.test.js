import { describe, expect, test } from '@jest/globals';

import { copilotAnswerOf } from '../../src/copilot/copilot-answer-of.js';

const claudeOutput = (decision, reason) => JSON.stringify({
	hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, ...reason === undefined ? {} : { permissionDecisionReason: reason } }
});

describe('the Copilot CLI answer of the regulator', () => {
	test('keeps a deny and its reason word for word', () => {
		expect(copilotAnswerOf({ exitCode: 0, stdout: claudeOutput('deny', 'Read `git status` instead.') }))
			.toEqual({ permissionDecision: 'deny', permissionDecisionReason: 'Read `git status` instead.' });
	});

	test('keeps an ask and an allow', () => {
		expect(copilotAnswerOf({ exitCode: 0, stdout: claudeOutput('ask', 'A person decides.') }))
			.toEqual({ permissionDecision: 'ask', permissionDecisionReason: 'A person decides.' });
		expect(copilotAnswerOf({ exitCode: 0, stdout: claudeOutput('allow') }))
			.toEqual({ permissionDecision: 'allow', permissionDecisionReason: '' });
	});

	test('answers a deny with the stderr text for exit code 2', () => {
		expect(copilotAnswerOf({ exitCode: 2, stderr: 'not allowed\n' }))
			.toEqual({ permissionDecision: 'deny', permissionDecisionReason: 'not allowed' });
	});

	test('answers nothing where the regulator printed nothing', () => {
		expect(copilotAnswerOf({ exitCode: 0 })).toBeNull();
	});

	test('answers nothing for output that is not a decision', () => {
		expect(copilotAnswerOf({ exitCode: 0, stdout: 'not json' })).toBeNull();
	});
});
