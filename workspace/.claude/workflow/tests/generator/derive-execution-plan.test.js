import { describe, expect, test } from '@jest/globals';

import { deriveExecutionPlan } from '../../src/generator/derive-execution-plan.js';

const stepTextOf = ({ step, create = 'none', modify = 'none', used, classLine = '**Class**: `Undo`' }) => [
		`#### Step ${step}: a step of the plan`,
		'',
		classLine,
		'',
		`**Files to create**: \`${create}\``,
		'',
		`**Files to modify**: \`${modify}\``,
		'',
		'**Files to delete**: `none`',
		'',
		...used === undefined ? [] : [`**Files used**: \`${used}\``, ''],
		'---',
		''
	].join('\n'),
	planTextOf = (steps) => ['# A plan', '', '## Implementation Plan', '', ...steps].join('\n'),
	THREE_STEPS = planTextOf([
		stepTextOf({ step: '1.1', modify: 'src/a.js' }),
		stepTextOf({ step: '1.2', modify: 'src/a.js' }),
		stepTextOf({ step: '2.1', create: 'src/b.js', used: 'src/a.js' })
	]),
	DEPENDENCIES = { '1.2': ['1.1'], '2.1': ['1.1', '1.2'] },
	CLASSES = { '1.1': 'Undo', '1.2': 'Undo', '2.1': 'Undo' };

describe('the execution plan derived from a plan text', () => {
	test('returns one group and the dependencies of the shared and the used file when the cap holds every file', () => {
		expect(deriveExecutionPlan({ planText: THREE_STEPS, groupFileCap: 50 })).toEqual({
			groups: [{ name: 'A', steps: ['1.1', '1.2', '2.1'] }],
			dependencies: DEPENDENCIES,
			classes: CLASSES
		});
	});

	test('returns one group for each phase and the same dependencies when the cap is one file', () => {
		expect(deriveExecutionPlan({ planText: THREE_STEPS, groupFileCap: 1 })).toEqual({
			groups: [{ name: 'A', steps: ['1.1', '1.2'] }, { name: 'B', steps: ['2.1'] }],
			dependencies: DEPENDENCIES,
			classes: CLASSES
		});
	});

	test('returns no dependency key for a step that states no file heading', () => {
		expect(deriveExecutionPlan({
			planText: planTextOf([
				stepTextOf({ step: '1.1', modify: 'src/a.js' }),
				'#### Step 1.2: a step with no file heading\n\n**Goal**: something.\n'
			]),
			groupFileCap: 50
		})).toEqual({ groups: [{ name: 'A', steps: ['1.1', '1.2'] }], dependencies: {}, classes: { '1.1': 'Undo' } });
	});

	test('returns no group and no dependency for a plan text with no Implementation Plan section', () => {
		expect(deriveExecutionPlan({ planText: '# A plan\n\n## Problem\n\nSomething.\n', groupFileCap: 50 }))
			.toEqual({ groups: [], dependencies: {}, classes: {} });
	});

	test('returns the class each step states, as written, and none for a step with no class line or two', () => {
		expect(deriveExecutionPlan({
			planText: planTextOf([
				stepTextOf({ step: '1.1', modify: 'src/a.js', classLine: '**Class**: `Migrate` — two teams change it together' }),
				stepTextOf({ step: '1.2', modify: 'src/b.js', classLine: '**Class**: `maybe`' }),
				stepTextOf({ step: '1.3', modify: 'src/c.js', classLine: '' }),
				stepTextOf({ step: '1.4', modify: 'src/d.js', classLine: '**Class**: `Undo`\n**Class**: `Repair`' })
			]),
			groupFileCap: 50
		}).classes).toEqual({ '1.1': 'Migrate', '1.2': 'maybe' });
	});
});
