import { describe, expect, test } from '@jest/globals';
import { DEFAULT_PROJECT_SETTINGS } from '../../src/project/default-project-settings.js';
import rules, { rulesOf } from '../../src/regulator/rules.js';
import { evaluateCommand } from '../../src/regulator/evaluate-command.js';

const MAVEN = {
		verification: { test: { command: './mvnw -q -o test', scope: '-Dtest={names}' }, lint: null },
		gate: DEFAULT_PROJECT_SETTINGS.gate
	},
	mavenRules = rulesOf(MAVEN),
	asAgent = (command, agentType) => evaluateCommand({ command, rules: mavenRules, context: { agentType } }),
	idsOf = (set) => set.map((rule) => rule.id);

describe('the rules for the defaults', () => {
	test('are the rule set the factory has always had', () => {
		expect(idsOf(rulesOf(DEFAULT_PROJECT_SETTINGS))).toEqual(idsOf(rules));
	});

	test('give the same reasons', () => {
		expect(rulesOf(DEFAULT_PROJECT_SETTINGS).map((rule) => rule.reason).filter((reason) => typeof reason === 'string'))
			.toEqual(rules.map((rule) => rule.reason).filter((reason) => typeof reason === 'string'));
	});
});

describe('the rules for a Maven project', () => {
	test('add one rule to refuse a worker\'s wider run and one to allow the scoped run', () => {
		expect(idsOf(mavenRules).toSorted()).toEqual([...idsOf(rules), 'worker-project-verification', 'project-verification'].toSorted());
	});

	test('refuse a wider run before any rule could allow it', () => {
		expect(idsOf(mavenRules).indexOf('worker-project-verification')).toBeLessThan(idsOf(mavenRules).indexOf('project-verification'));
	});

	test('allow it before the catch-all refuses it', () => {
		expect(idsOf(mavenRules).indexOf('project-verification')).toBe(idsOf(mavenRules).indexOf('workflow-agent-catch-all') - 1);
	});

	test.each([['workflow-worker'], ['workflow-gate'], ['workflow-check']])(
		'allow %s the test command over named test classes',
		(agentType) => {
			expect(asAgent('./mvnw -q -o test -Dtest=OrderServiceTests', agentType).decision).toBe('allow');
		}
	);

	test('refuse a worker the whole suite, and name the scoped form', () => {
		const answer = asAgent('./mvnw -q -o test', 'workflow-worker');
		expect(answer.decision).toBe('deny');
		expect(answer.reason).toMatch(/-Dtest=<your own test names>/u);
	});

	test('refuse a worker a wildcard', () => {
		expect(asAgent('./mvnw -q -o test -Dtest=*Tests', 'workflow-worker').decision).toBe('deny');
	});

	test('refuse a gate the whole suite outside its make goal', () => {
		expect(asAgent('./mvnw -q -o test', 'workflow-gate').decision).toBe('deny');
	});

	test('refuse any other Maven goal to a workflow agent', () => {
		expect(asAgent('./mvnw -q -o spring-boot:run', 'workflow-worker').decision).toBe('deny');
	});

	test('tell a worker the project\'s form when it reaches for a make goal', () => {
		expect(asAgent('make test', 'workflow-worker').reason).toMatch(/^Run `\.\/mvnw -q -o test -Dtest=<your own test names>`, bare/u);
	});

	test('tell a gate the project\'s form to narrow a red suite', () => {
		expect(asAgent('make test', 'workflow-gate').reason).toMatch(/run `\.\/mvnw -q -o test -Dtest=<name>` — it is yours/u);
	});

	test('keep jest scoped for a worker as before', () => {
		expect(asAgent('jest', 'workflow-worker').decision).toBe('deny');
	});

	test('leave the main session to its own permissions', () => {
		expect(asAgent('./mvnw -q -o test', undefined).decision).toBe('no-match');
	});
});
