import { describe, expect, test } from '@jest/globals';

import { stepClassFaults } from '../../src/generator/step-class-faults.js';

const stepOf = ({ step, classLines }) => ({ step, body: [...classLines, '**Files to create**: `none`'].join('\n') }),
	QUESTION = 'ask "if this turns out to be wrong, what does it take to put it right?" and state Undo, Repair, Migrate or Answer';

describe('the faults of the class of each step', () => {
	test('answers no fault when each step states a class and the sidecar carries the same', () => {
		expect(stepClassFaults({
			steps: [stepOf({ step: '1.1', classLines: ['**Class**: `Undo`'] }), stepOf({ step: '1.2', classLines: ['**Class**: Answer'] })],
			block: { classes: { '1.1': 'Undo', '1.2': 'Answer' } }
		})).toEqual([]);
	});

	test('answers a fault that asks the question for a step with no class line', () => {
		expect(stepClassFaults({ steps: [stepOf({ step: '1.1', classLines: [] })], block: { classes: {} } }))
			.toEqual([{ step: '1.1', fault: `this step states no **Class** line; ${QUESTION}` }]);
	});

	test('answers a fault for a step that states two class lines', () => {
		expect(stepClassFaults({ steps: [stepOf({ step: '1.1', classLines: ['**Class**: `Undo`', '**Class**: `Repair`'] })], block: { classes: {} } }))
			.toEqual([{ step: '1.1', fault: 'this step states 2 **Class** lines, and a step states one class' }]);
	});

	test('answers a fault for a class line that names no class', () => {
		expect(stepClassFaults({ steps: [stepOf({ step: '1.1', classLines: ['**Class**:'] })], block: { classes: {} } }))
			.toEqual([{ step: '1.1', fault: 'this step states the class "", and a class is Undo, Repair, Migrate or Answer' }]);
	});

	test('answers a fault for a name with the wrong capital', () => {
		expect(stepClassFaults({ steps: [stepOf({ step: '1.1', classLines: ['**Class**: `undo`'] })], block: { classes: { '1.1': 'undo' } } }))
			.toEqual([{ step: '1.1', fault: 'this step states the class "undo", and a class is Undo, Repair, Migrate or Answer' }]);
	});

	test('answers a fault for a block with no classes, as a sidecar written before classes', () => {
		expect(stepClassFaults({ steps: [stepOf({ step: '1.1', classLines: ['**Class**: `Undo`'] })], block: {} }))
			.toEqual([{ step: '1.1', fault: 'the sidecar states no class for this step, and the prose states "Undo"; write the sidecar again' }]);
	});

	test('answers a fault for a sidecar class that differs from the prose', () => {
		expect(stepClassFaults({ steps: [stepOf({ step: '1.1', classLines: ['**Class**: `Repair`'] })], block: { classes: { '1.1': 'Undo' } } }))
			.toEqual([{ step: '1.1', fault: 'the sidecar states the class "Undo" for this step, and the prose states "Repair"' }]);
	});

	test('answers a fault for a sidecar class of a step the prose does not state', () => {
		expect(stepClassFaults({ steps: [stepOf({ step: '1.1', classLines: ['**Class**: `Undo`'] })], block: { classes: { '1.1': 'Undo', '9.9': 'Undo' } } }))
			.toEqual([{ step: '9.9', fault: 'the sidecar states a class for this step, and the prose states no step heading for it' }]);
	});

	test('answers only the prose fault when the prose class is no class, whatever the sidecar carries', () => {
		expect(stepClassFaults({ steps: [stepOf({ step: '1.1', classLines: ['**Class**: `Maybe`'] })], block: { classes: {} } }))
			.toEqual([{ step: '1.1', fault: 'this step states the class "Maybe", and a class is Undo, Repair, Migrate or Answer' }]);
	});
});
