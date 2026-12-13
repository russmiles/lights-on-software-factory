import { describe, test, expect } from '@jest/globals';
import { checkOutputRedirectRule } from '../../../src/regulator/rules/check-output-redirect.js';

describe('checkOutputRedirectRule', () => {
	test('denies, and names the file the command would write', () => {
		expect(checkOutputRedirectRule.decision).toBe('deny');
		expect(checkOutputRedirectRule.reason('git diff > a.patch')).toMatch(/a\.patch/u);
	});

	test('says in its reason which redirects stay allowed', () => {
		expect(checkOutputRedirectRule.reason('git diff > a.patch')).toMatch(/\/dev\/null/u);
	});

	test('applies to a check agent', () => {
		expect(checkOutputRedirectRule.appliesTo({ agentType: 'workflow-check' })).toBe(true);
	});

	test.each([['workflow-worker'], ['workflow-gate'], ['general-purpose'], [undefined]])(
		'does not apply to %s, which answers by the rule of its own role',
		(agentType) => {
			expect(checkOutputRedirectRule.appliesTo({ agentType })).toBe(false);
		}
	);

	test.each([['git diff > a.patch'], ['echo x >> src/a.js'], ['cat a.js > /tmp/claude-transient/b.js'], ['git status &> status.txt']])(
		'matches %s, which writes a file',
		(command) => {
			expect(checkOutputRedirectRule.matchRaw(command)).toBe(true);
		}
	);

	test.each([['git diff'], ['git diff 2> /dev/null'], ['git diff 2>&1 | head'], ['grep -n "a > b" src/a.js']])(
		'does not match %s, which writes no file',
		(command) => {
			expect(checkOutputRedirectRule.matchRaw(command)).toBe(false);
		}
	);
});
