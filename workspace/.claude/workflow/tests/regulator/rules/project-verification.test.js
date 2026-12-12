import { describe, expect, test } from '@jest/globals';
import { DEFAULT_PROJECT_SETTINGS } from '../../../src/project/default-project-settings.js';
import {
	hasProjectVerification,
	projectVerificationRuleOf,
	workerProjectVerificationRuleOf
} from '../../../src/regulator/rules/project-verification.js';

const MAVEN = {
		verification: { test: { command: './mvnw -q -o test', scope: '-Dtest={names}' }, lint: null },
		gate: DEFAULT_PROJECT_SETTINGS.gate
	},
	PYTHON = {
		verification: { test: { command: 'pytest', scope: '{files}' }, lint: { command: 'ruff check', scope: '{files}' } },
		gate: DEFAULT_PROJECT_SETTINGS.gate
	},
	tokens = (command) => command.split(' ');

describe('hasProjectVerification', () => {
	test('is false for the defaults, so the rule set stays as it was', () => {
		expect(hasProjectVerification(DEFAULT_PROJECT_SETTINGS)).toBe(false);
	});

	test.each([[MAVEN], [PYTHON]])('is true for a project that names its own commands', (settings) => {
		expect(hasProjectVerification(settings)).toBe(true);
	});
});

describe('workerProjectVerificationRuleOf', () => {
	const rule = workerProjectVerificationRuleOf(MAVEN);

	test('denies, and only a worker', () => {
		expect(rule.decision).toBe('deny');
		expect(rule.appliesTo({ agentType: 'workflow-worker' })).toBe(true);
		expect(rule.appliesTo({ agentType: 'workflow-gate' })).toBe(false);
		expect(rule.appliesTo({ agentType: undefined })).toBe(false);
	});

	test('names the project\'s own form in its reason', () => {
		expect(rule.reason).toMatch(/`\.\/mvnw -q -o test -Dtest=<your own test names>`/u);
	});

	test.each([
		['./mvnw -q -o test'],
		['./mvnw -q -o test -Dtest=*'],
		['./mvnw -q -o test -Dtest=Order*'],
		['./mvnw -q -o test -Dtest=OrderServiceTests -DfailIfNoTests=false'],
		['./mvnw -q -o test verify']
	])('matches %s, a run wider than the worker\'s own tests', (command) => {
		expect(rule.matchSegment(tokens(command))).toBe(true);
	});

	test.each([
		['./mvnw -q -o test -Dtest=OrderServiceTests'],
		['./mvnw -q -o test -Dtest=OrderServiceTests,PriceFormatterTests#printsTheAmount'],
		['./mvnw -q -o package'],
		['jest'],
		['eslint .']
	])('does not match %s, which keeps to its scope or is not the project\'s command', (command) => {
		expect(rule.matchSegment(tokens(command))).toBe(false);
	});

	test('scopes a lint command that the project names', () => {
		const python = workerProjectVerificationRuleOf(PYTHON);
		expect(python.matchSegment(tokens('ruff check .'))).toBe(true);
		expect(python.matchSegment(tokens('ruff check src/a.py'))).toBe(false);
		expect(python.matchSegment(tokens('pytest'))).toBe(true);
		expect(python.matchSegment(tokens('pytest tests/test_a.py'))).toBe(false);
	});
});

describe('projectVerificationRuleOf', () => {
	const rule = projectVerificationRuleOf(MAVEN);

	test('allows, with no reason, and only a workflow agent', () => {
		expect(rule.decision).toBe('allow');
		expect(rule.reason).toBeUndefined();
		expect(rule.appliesTo({ agentType: 'workflow-worker' })).toBe(true);
		expect(rule.appliesTo({ agentType: 'workflow-check' })).toBe(true);
		expect(rule.appliesTo({ agentType: 'general-purpose' })).toBe(false);
	});

	test.each([
		['./mvnw -q -o test -Dtest=OrderServiceTests', true],
		['./mvnw -q -o test -Dtest=OrderServiceTests,InvoiceControllerTests', true],
		['./mvnw -q -o test', false],
		['./mvnw -q -o test -Dtest=*', false],
		['./mvnw -q test -Dtest=OrderServiceTests', false],
		['./mvnw spring-boot:run', false]
	])('matches %s: %s', (command, allowed) => {
		expect(rule.matchSegment(tokens(command))).toBe(allowed);
	});
});
