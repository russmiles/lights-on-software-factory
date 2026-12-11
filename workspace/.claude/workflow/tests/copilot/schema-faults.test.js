import { describe, expect, test } from '@jest/globals';

import { schemaFaults } from '../../src/copilot/schema-faults.js';

const SCHEMA = {
	type: 'object',
	required: ['kind', 'claims'],
	properties: {
		kind: { type: 'string', enum: ['step'] },
		green: { type: 'boolean' },
		claims: { type: 'array', items: { type: 'object', required: ['step'], properties: { step: { type: 'string', enum: ['1.1'] } } } }
	}
};

describe('the faults of a value against a JSON Schema', () => {
	test('answers none for a value that follows it, with a key it does not name', () => {
		expect(schemaFaults({ schema: SCHEMA, value: { kind: 'step', claims: [{ step: '1.1' }], extra: 1 } })).toEqual([]);
	});

	test('names each absent required key, a wrong type, and a value outside its enum, by its path', () => {
		expect(schemaFaults({ schema: SCHEMA, value: { kind: 'gate', green: 'yes', claims: [{ step: '2.1' }, {}] } })).toEqual([
			'answer.kind is "gate", and it must be one of "step"',
			'answer.green is not of type boolean',
			'answer.claims[0].step is "2.1", and it must be one of "1.1"',
			'answer.claims[1] states no "step"'
		]);
	});

	test('names an absent required key', () => {
		expect(schemaFaults({ schema: SCHEMA, value: { kind: 'step' } })).toEqual(['answer states no "claims"']);
	});

	test('answers one fault for a value that is not an object', () => {
		expect(schemaFaults({ schema: SCHEMA, value: 'done' })).toEqual(['answer is not of type object']);
	});
});
