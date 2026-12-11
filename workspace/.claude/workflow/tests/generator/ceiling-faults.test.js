import { describe, expect, test } from '@jest/globals';

import { ceilingFaults } from '../../src/generator/ceiling-faults.js';

const faultsOf = (planText) => ceilingFaults({ planText });

describe('the faults of the ceiling a plan states', () => {
	test('answers no fault for no ceiling line, Undo with no reason, or a raised ceiling with its reason', () => {
		expect([faultsOf(''), faultsOf('**Ceiling**: `Undo`'), faultsOf('**Ceiling**: `Repair` — the team reviews each run')]).toEqual([[], [], []]);
	});

	test('answers a fault for a raised ceiling with no reason', () => {
		expect(faultsOf('**Ceiling**: `Migrate`')).toEqual([{
			step: '',
			fault: 'the plan raises the ceiling to "Migrate" and states no reason; raising a ceiling is a recorded decision, so state why after the class'
		}]);
	});

	test('answers a fault for a ceiling that is no class', () => {
		expect(faultsOf('**Ceiling**: `Everything` — why not')).toEqual([{ step: '', fault: 'the plan states the ceiling "Everything", and a ceiling is Undo, Repair, Migrate or Answer' }]);
	});

	test('answers one fault for two ceiling lines', () => {
		expect(faultsOf('**Ceiling**: `Undo`\n**Ceiling**: `Repair` — why')).toEqual([{ step: '', fault: 'the plan states 2 **Ceiling** lines, and a run has one ceiling' }]);
	});
});
