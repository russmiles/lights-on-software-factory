import { describe, expect, test } from '@jest/globals';

import { heldStepsOf } from '../../src/generator/held-steps-of.js';

const BLOCK = {
	groups: [{ name: 'A', steps: ['1.1', '1.2'] }, { name: 'B', steps: ['2.1', '2.2', '2.3'] }],
	dependencies: { '2.2': ['2.1'], '2.3': ['2.2'] },
	classes: { '1.1': 'Undo', '1.2': 'Undo', '2.1': 'Migrate', '2.2': 'Undo', '2.3': 'Undo' }
};

describe('the steps a run holds for a person', () => {
	test('holds a step above the ceiling, and each step that waits for it, directly or not', () => {
		expect(heldStepsOf({ block: BLOCK, ceiling: 'Undo' })).toEqual([
			{ step: '2.1', stepClass: 'Migrate', heldFor: 'above' },
			{ step: '2.2', stepClass: 'Undo', heldFor: '2.1' },
			{ step: '2.3', stepClass: 'Undo', heldFor: '2.1' }
		]);
	});

	test('holds nothing where the ceiling reaches the highest class', () => {
		expect(heldStepsOf({ block: BLOCK, ceiling: 'Migrate' })).toEqual([]);
	});

	test('holds no step that is complete, and nothing for waiting on it', () => {
		expect(heldStepsOf({ block: BLOCK, ceiling: 'Undo', completed: ['2.1'] })).toEqual([]);
	});

	test('holds a step with no class as Repair, because unclassified is never Undo', () => {
		expect(heldStepsOf({ block: { groups: [{ name: 'A', steps: ['1.1'] }], dependencies: {}, classes: {} }, ceiling: 'Undo' }))
			.toEqual([{ step: '1.1', stepClass: 'Repair', heldFor: 'above' }]);
	});

	test('holds a dependent in a later group', () => {
		expect(heldStepsOf({
			block: { groups: [{ name: 'A', steps: ['1.1'] }, { name: 'B', steps: ['2.1'] }], dependencies: { '2.1': ['1.1'] }, classes: { '1.1': 'Repair', '2.1': 'Undo' } },
			ceiling: 'Undo'
		}).map((one) => one.step)).toEqual(['1.1', '2.1']);
	});
});
