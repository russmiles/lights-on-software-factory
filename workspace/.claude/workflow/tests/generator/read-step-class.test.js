import { describe, expect, test } from '@jest/globals';

import { readStepClass } from '../../src/generator/read-step-class.js';

const bodyOf = (lines) => lines.join('\n');

describe('the class a step body states', () => {
	test('answers the backquoted class of the class line', () => {
		expect(readStepClass(bodyOf(['**Goal**: something.', '', '**Class**: `Undo`', '', '**Files to create**: `none`']))).toEqual(['Undo']);
	});

	test('answers the first word of a class line with no backquote', () => {
		expect(readStepClass('**Class**: Migrate')).toEqual(['Migrate']);
	});

	test('answers the class and not the reason that follows it', () => {
		expect(readStepClass('**Class**: `Repair` — a fix inside the team puts it right')).toEqual(['Repair']);
		expect(readStepClass('**Class**: Repair — a fix inside the team puts it right')).toEqual(['Repair']);
	});

	test('answers the name as written, so a check can refuse a name that is no class', () => {
		expect(readStepClass('**Class**: `undo`')).toEqual(['undo']);
	});

	test('answers an empty name for a class line that names nothing', () => {
		expect(readStepClass('**Class**:')).toEqual(['']);
	});

	test('answers each class line of a body that states two', () => {
		expect(readStepClass(bodyOf(['**Class**: `Undo`', '**Class**: `Answer`']))).toEqual(['Undo', 'Answer']);
	});

	test('answers no class for a body that names the heading only inside a sentence', () => {
		expect(readStepClass('- Read the **Class**: line of the step.')).toEqual([]);
	});

	test('answers no class for a body with no class line', () => {
		expect(readStepClass('**Files to create**: `none`')).toEqual([]);
	});
});
