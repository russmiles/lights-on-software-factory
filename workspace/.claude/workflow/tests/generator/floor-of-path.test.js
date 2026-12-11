import { describe, expect, test } from '@jest/globals';

import { floorOfPath, isReadByFactory } from '../../src/generator/floor-of-path.js';

const entryOf = ({ at, select, floor }) => ({ at, select, floor }),
	SRC = entryOf({ at: 1, select: { paths: ['src/**'] }, floor: 'Repair' }),
	BILLING = entryOf({ at: 2, select: { paths: ['src/billing/**'] }, floor: 'Migrate' }),
	ALSO_SRC = entryOf({ at: 3, select: { paths: ['src/**'] }, floor: 'Repair' }),
	CONFIG = entryOf({ at: 4, select: { paths: ['src/config/**'], environments: ['production'] }, floor: 'Answer' });

describe('the floor of one path', () => {
	test('answers the entry whose paths cover it', () => {
		expect(floorOfPath({ path: 'src/a.js', entries: [SRC] })).toBe(SRC);
	});

	test('answers the highest floor where several entries cover it', () => {
		expect(floorOfPath({ path: 'src/billing/pay.js', entries: [SRC, BILLING] })).toBe(BILLING);
	});

	test('answers the first entry of the highest floor', () => {
		expect(floorOfPath({ path: 'src/a.js', entries: [SRC, ALSO_SRC] })).toBe(SRC);
	});

	test('answers null for a path no entry covers', () => {
		expect(floorOfPath({ path: 'tests/a.test.js', entries: [SRC, BILLING] })).toBeNull();
	});

	test('does not apply an entry that also states a selector the factory does not read', () => {
		expect(floorOfPath({ path: 'src/config/app.js', entries: [SRC, CONFIG] })).toBe(SRC);
	});
});

describe('an entry the factory reads', () => {
	test('is one whose only selector is paths', () => {
		expect([isReadByFactory(SRC), isReadByFactory(CONFIG), isReadByFactory(entryOf({ at: 5, select: { config_keys: ['a'] }, floor: 'Repair' }))])
			.toEqual([true, false, false]);
	});
});
