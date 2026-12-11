import { describe, expect, test } from '@jest/globals';

import { ceilingOf } from '../../src/generator/ceiling-of.js';

const DEFAULT = { name: 'Undo', reason: 'Decision4: an unattended run closes only Undo', stated: false };

describe('the ceiling of a plan', () => {
	test('is Undo, with the reason of Decision4, for a plan that states none', () => {
		expect(ceilingOf('## Implementation Plan\n')).toEqual(DEFAULT);
	});

	test('is the class a plan states with its reason', () => {
		expect(ceilingOf('**Ceiling**: `Repair` — the team reviews each run')).toEqual({ name: 'Repair', reason: 'the team reviews each run', stated: true });
	});

	test('stays Undo for a raised ceiling with no reason, a name that is no class, or two lines', () => {
		expect([
			ceilingOf('**Ceiling**: `Repair`'),
			ceilingOf('**Ceiling**: `Revert` — why'),
			ceilingOf('**Ceiling**: `Repair` — one\n**Ceiling**: `Migrate` — two')
		]).toEqual([DEFAULT, DEFAULT, DEFAULT]);
	});
});
