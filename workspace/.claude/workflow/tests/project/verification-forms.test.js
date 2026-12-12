import { describe, expect, test } from '@jest/globals';
import { DEFAULT_PROJECT_SETTINGS } from '../../src/project/default-project-settings.js';
import { narrowVerificationOf, ownVerificationOf } from '../../src/project/verification-forms.js';

const MAVEN = {
	verification: { test: { command: './mvnw -q -o test', scope: '-Dtest={names}' }, lint: null },
	gate: DEFAULT_PROJECT_SETTINGS.gate
};

describe('ownVerificationOf', () => {
	test('names jest and eslint by default, as a worker has always been told them', () => {
		expect(ownVerificationOf(DEFAULT_PROJECT_SETTINGS)).toBe('`jest <your own test file>` and `eslint <your own files>`');
	});

	test('names a Maven project\'s test command alone', () => {
		expect(ownVerificationOf(MAVEN)).toBe('`./mvnw -q -o test -Dtest=<your own test names>`');
	});
});

describe('narrowVerificationOf', () => {
	test('names jest and eslint over one file by default', () => {
		expect(narrowVerificationOf(DEFAULT_PROJECT_SETTINGS)).toBe('run `jest <file>` or `eslint <file>` bare — both are yours');
	});

	test('names a Maven project\'s test command over one name', () => {
		expect(narrowVerificationOf(MAVEN)).toBe('run `./mvnw -q -o test -Dtest=<name>` — it is yours');
	});
});
