import { describe, expect, test } from '@jest/globals';

import { answerOfEvents } from '../../src/copilot/answer-of-events.js';

const said = (content) => ({ type: 'assistant.message', data: { content } }),
	END = { type: 'result', sessionId: 's-1' };

describe('the answer of a Copilot CLI session', () => {
	test('is the last assistant text that holds any, with its JSON value and the session id', () => {
		expect(answerOfEvents([said('{"a":1}'), said('{"a":2}'), said(''), END])).toEqual({ text: '{"a":2}', value: { a: 2 }, sessionId: 's-1' });
	});

	test('reads the JSON of a fenced block, and of a text around one object', () => {
		expect([
			answerOfEvents([said('```json\n{"a":1}\n```')]).value,
			answerOfEvents([said('Here it is: {"a":{"b":2}} and that is all.')]).value
		]).toEqual([{ a: 1 }, { a: { b: 2 } }]);
	});

	test('holds no value for a text with no JSON, and no text for a session that said nothing', () => {
		expect([answerOfEvents([said('I did it.')]).value, answerOfEvents([END])]).toEqual([undefined, { text: '', value: undefined, sessionId: 's-1' }]);
	});
});
