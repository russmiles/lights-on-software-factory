import { describe, expect, test } from '@jest/globals';

import { runWorkflow } from '../../src/copilot/run-workflow.js';

const SCRIPT = [
	'export const meta = { name: "a" };',
	'phase("One");',
	'const both = await parallel([() => agent("a", { label: "x" }), () => { throw new Error("no"); }]);',
	'log(`got ${both[0]} and ${both[1]}`);',
	'return { both };'
].join('\n');

describe('a workflow script run outside the Workflow tool', () => {
	test('runs the body with agent, parallel, log and phase, and answers what it returns', async () => {
		const lines = [],
			phases = [],
			answered = await runWorkflow({ scriptText: SCRIPT, agent: (prompt) => Promise.resolve(`${prompt}!`), log: (line) => lines.push(line), phase: (title) => phases.push(title) });

		expect([answered.both, lines, phases]).toEqual([['a!', null], ['got a! and null'], ['One']]);
	});
});
