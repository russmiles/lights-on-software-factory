import { describe, expect, test } from '@jest/globals';

import { readPlanCeiling } from '../../src/generator/read-plan-ceiling.js';

describe('the ceilings a plan states', () => {
	test('answers the class and the reason of a ceiling line', () => {
		expect(readPlanCeiling('## Implementation Plan\n\n**Ceiling**: `Repair` — the team reviews each run before it merges\n'))
			.toEqual([{ name: 'Repair', reason: 'the team reviews each run before it merges' }]);
	});

	test('answers a bare class and a reason after a colon', () => {
		expect(readPlanCeiling('**Ceiling**: Migrate: both teams watch the run')).toEqual([{ name: 'Migrate', reason: 'both teams watch the run' }]);
	});

	test('answers an empty reason for a ceiling line that gives none', () => {
		expect(readPlanCeiling('**Ceiling**: `Undo`')).toEqual([{ name: 'Undo', reason: '' }]);
	});

	test('answers no ceiling inside a fenced block, and none for a plan with no line', () => {
		expect(readPlanCeiling('```markdown\n**Ceiling**: `Answer` — an example\n```\n')).toEqual([]);
		expect(readPlanCeiling('## Implementation Plan\n')).toEqual([]);
	});

	test('answers each line of a plan that states two', () => {
		expect(readPlanCeiling('**Ceiling**: `Undo`\n**Ceiling**: `Repair` — why').map((one) => one.name)).toEqual(['Undo', 'Repair']);
	});
});
