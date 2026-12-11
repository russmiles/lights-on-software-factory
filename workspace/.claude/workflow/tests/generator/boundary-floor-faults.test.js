import { describe, expect, test } from '@jest/globals';

import { boundaryFloorFaults } from '../../src/generator/boundary-floor-faults.js';

const stepOf = ({ step, stepClass = 'Undo', files }) => ({
		step,
		body: [
			...stepClass === null ? [] : [`**Class**: \`${stepClass}\``],
			'**Files to create**: `none`',
			'**Files to modify**:',
			'',
			...files.map((file, index) => `${index + 1}. \`${file}\``),
			'',
			'**Files to delete**: `none`'
		].join('\n')
	}),
	MAP = {
		path: 'boundary-map.yaml',
		entries: [
			{ at: 1, select: { paths: ['src/**'] }, floor: 'Repair' },
			{ at: 2, select: { paths: ['src/greeting/**', 'src/format-*.js'] }, floor: 'Migrate' }
		]
	},
	faultsOf = (steps, boundaryMap = MAP) => boundaryFloorFaults({ steps, boundaryMap, transientDir: '/tmp/claude-transient' });

describe('the faults of a class below the floor of its ground', () => {
	test('answers a fault that names the file, the floor and the entry, for the highest floor the step meets', () => {
		expect(faultsOf([stepOf({ step: '1.1', files: ['src/a.js', 'src/format-greeting.js'] })])).toEqual([{
			step: '1.1',
			fault: 'this step is class "Undo", and boundary-map.yaml entry 2 (paths "src/greeting/**", "src/format-*.js") floors the file "src/format-greeting.js" at "Migrate"; raise the class, or change the map on the record'
		}]);
	});

	test('answers no fault for a class at the floor or above it', () => {
		expect(faultsOf([
			stepOf({ step: '1.1', stepClass: 'Migrate', files: ['src/format-greeting.js'] }),
			stepOf({ step: '1.2', stepClass: 'Answer', files: ['src/a.js'] })
		])).toEqual([]);
	});

	test('answers a fault for a class below a floor that is not the highest', () => {
		expect(faultsOf([stepOf({ step: '1.1', stepClass: 'Undo', files: ['src/a.js'] })])[0].fault)
			.toMatch(/^this step is class "Undo", and boundary-map.yaml entry 1 .* at "Repair"/u);
	});

	test('answers no fault for ground no entry covers, which is a map gap', () => {
		expect(faultsOf([stepOf({ step: '1.1', files: ['tests/a.test.js'] })])).toEqual([]);
	});

	test('answers no fault for a marker, which is no ground of the project', () => {
		expect(faultsOf([stepOf({ step: '1.1', files: ['/tmp/claude-transient/plan/m.json'] })], {
			path: 'boundary-map.yaml',
			entries: [{ at: 1, select: { paths: ['**'] }, floor: 'Answer' }]
		})).toEqual([]);
	});

	test('answers no fault for a step with no class, which the class check names', () => {
		expect(faultsOf([stepOf({ step: '1.1', stepClass: null, files: ['src/format-greeting.js'] })])).toEqual([]);
	});

	test('answers no fault for a plan with no map', () => {
		expect(faultsOf([stepOf({ step: '1.1', files: ['src/format-greeting.js'] })], null)).toEqual([]);
	});
});
