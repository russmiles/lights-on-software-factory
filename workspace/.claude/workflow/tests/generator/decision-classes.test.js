import { describe, expect, test } from '@jest/globals';

import { decisionClasses, isDecisionClass, rankOfClass } from '../../src/generator/decision-classes.js';

describe('the classes of Decision4', () => {
	test('are the four classes from the lowest to the highest', () => {
		expect(decisionClasses).toEqual(['Undo', 'Repair', 'Migrate', 'Answer']);
	});

	test('rank each class above the one before it', () => {
		expect(['Undo', 'Repair', 'Migrate', 'Answer'].map(rankOfClass)).toEqual([0, 1, 2, 3]);
	});

	test('rank a name that is no class at -1', () => {
		expect(rankOfClass('undo')).toBe(-1);
	});

	test('accept a class and refuse a name with the wrong capital', () => {
		expect([isDecisionClass('Migrate'), isDecisionClass('migrate'), isDecisionClass('')]).toEqual([true, false, false]);
	});
});
