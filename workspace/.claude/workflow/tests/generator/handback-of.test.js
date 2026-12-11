import { describe, expect, test } from '@jest/globals';

import { handbackOf } from '../../src/generator/handback-of.js';

const body = (stepClass, file) => [`**Class**: \`${stepClass}\``, '', `**Files to modify**: \`${file}\``, '', '**Files to create**: `none`', '', '**Files to delete**: `none`', '', '- Do the work.'].join('\n'),
	STEPS = [
		{ step: '2.1', title: 'Rename the greeting module', body: body('Migrate', 'src/format-greeting.js') },
		{ step: '2.2', title: 'Use the new name', body: body('Undo', 'src/use.js') }
	],
	MAP = {
		path: 'boundary-map.yaml',
		entries: [{ at: 1, select: { paths: ['src/format-*.js'] }, floor: 'Migrate', put_right: 'Every caller moves with it', answerer: 'The module owner' }]
	},
	CEILING = { name: 'Undo', reason: 'Decision4: an unattended run closes only Undo', stated: false },
	textOf = (held, boundaryMap = MAP) => handbackOf({ planPath: 'plans/a-plan.md', ceiling: CEILING, held, steps: STEPS, boundaryMap, transientDir: '/tmp/claude-transient' });

describe('the handback of a run', () => {
	const text = textOf([{ step: '2.1', stepClass: 'Migrate', heldFor: 'above' }, { step: '2.2', stepClass: 'Undo', heldFor: '2.1' }]);

	test('names the plan, the ceiling and its reason, and the count of held steps', () => {
		expect(text.split('\n')[0]).toBe('# Handback: plans/a-plan.md');
		expect(text).toContain('The ceiling of this run is `Undo`: Decision4: an unattended run closes only Undo. The run closed only the steps at or under it, and held 2 step(s) for a person.');
	});

	test('states the step, its class and the floor that set it, with the put-right and the answerer', () => {
		expect(text).toContain('## Step 2.1: Rename the greeting module\n\n**Class**: `Migrate`\n\n- **Floor**: `Migrate`, set by boundary-map.yaml entry 1 (paths "src/format-*.js") for `src/format-greeting.js`.\n- **Put right**: Every caller moves with it\n- **Answerer**: The module owner');
	});

	test('states why each step is held', () => {
		expect(text).toContain('**Held because**: its class, `Migrate`, is above the ceiling of this run, `Undo`.');
		expect(text).toContain('**Held because**: it waits for step 2.1, which is held.');
	});

	test('states what a person receives at Migrate: two real options, or one forced', () => {
		expect(text).toContain('### What a person receives at Migrate\n\nAt least two real options');
		expect(text).toContain('- **Option 2:**');
	});

	test('carries the step as the plan states it', () => {
		expect(text).toContain('### The step, as the plan states it\n\n**Class**: `Migrate`');
	});

	test('states the choice story at Repair and evidence with no recommendation at Answer', () => {
		expect(textOf([{ step: '2.2', stepClass: 'Repair', heldFor: 'above' }])).toContain('- **Chose:**\n- **Over:**\n- **Because:**\n- **Commits us to:**');
		expect(textOf([{ step: '2.2', stepClass: 'Answer', heldFor: 'above' }])).toContain('Evidence and challenge, with no recommendation');
	});

	test('says the plan states the class where no entry floors the files of the step', () => {
		expect(textOf([{ step: '2.1', stepClass: 'Migrate', heldFor: 'above' }], null))
			.toContain('**Floor**: no entry of the boundary map floors the files of this step; the plan states its class.');
	});
});
