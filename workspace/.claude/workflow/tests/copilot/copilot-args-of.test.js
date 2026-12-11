import { describe, expect, test } from '@jest/globals';

import { copilotArgsOf } from '../../src/copilot/copilot-args-of.js';

describe('the arguments of one copilot process', () => {
	test('run the custom agent of the role, in JSON lines, with every tool, no question and no update', () => {
		expect(copilotArgsOf({ prompt: 'p', agentType: 'workflow-gate', usagePath: 'u.json' })).toEqual([
			'-p', 'p', '--agent', 'workflow-gate', '--trust-folder', '--output-format', 'json', '--allow-all-tools', '--no-ask-user', '--no-auto-update',
			'--usage-output-file', 'u.json', '--secret-env-vars', 'COPILOT_GITHUB_TOKEN', 'GH_TOKEN', 'GITHUB_TOKEN'
		]);
	});

	test('trust the working directory, because Copilot CLI loads no hook of a folder it does not trust', () => {
		expect(copilotArgsOf({ prompt: 'p', agentType: 'r', usagePath: 'u' })).toContain('--trust-folder');
	});

	test('resume the session named, where one is', () => {
		expect(copilotArgsOf({ prompt: 'p', agentType: 'r', usagePath: 'u', resume: 's-1' })).toContain('--resume');
	});
});
