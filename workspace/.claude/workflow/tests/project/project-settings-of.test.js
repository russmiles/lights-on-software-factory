import { describe, expect, test } from '@jest/globals';
import { DEFAULT_PROJECT_SETTINGS } from '../../src/project/default-project-settings.js';
import { projectSettingsOf } from '../../src/project/project-settings-of.js';

describe('projectSettingsOf', () => {
	test('an empty project file keeps every default', () => {
		expect(projectSettingsOf({})).toEqual(DEFAULT_PROJECT_SETTINGS);
	});

	test('the defaults are jest and eslint over named files, and the two gate goals of the makefile', () => {
		expect(DEFAULT_PROJECT_SETTINGS).toEqual({
			verification: {
				test: { command: 'jest', scope: '{files}' },
				lint: { command: 'eslint', scope: '{files}' }
			},
			gate: { serial: 'workflow-serial-gate', final: 'workflow-final-gate' }
		});
	});

	test('a Maven project names its test command and no lint', () => {
		expect(projectSettingsOf({
			verification: { test: { command: './mvnw -q -o test', scope: '-Dtest={names}' }, lint: null }
		})).toEqual({
			verification: { test: { command: './mvnw -q -o test', scope: '-Dtest={names}' }, lint: null },
			gate: { serial: 'workflow-serial-gate', final: 'workflow-final-gate' }
		});
	});

	test('a project that names only its test command keeps the default lint', () => {
		expect(projectSettingsOf({ verification: { test: { command: 'pytest', scope: '{files}' } } }).verification.lint)
			.toEqual({ command: 'eslint', scope: '{files}' });
	});

	test('a project may name its own gate goals under the workflow- prefix', () => {
		expect(projectSettingsOf({ gate: { serial: 'workflow-quick-gate' } }).gate)
			.toEqual({ serial: 'workflow-quick-gate', final: 'workflow-final-gate' });
	});

	test.each([
		[[], /one JSON object/u],
		[null, /one JSON object/u],
		[{ verification: { test: null } }, /verification.test cannot be null/u],
		[{ verification: { test: { command: '', scope: '{files}' } } }, /verification.test.command/u],
		[{ verification: { test: { command: './mvnw test', scope: '-Dtest=*' } } }, /verification.test.scope must hold/u],
		[{ verification: { test: { command: './mvnw test', scope: '{names}{names}' } } }, /verification.test.scope must hold/u],
		[{ verification: { test: { command: './mvnw test', scope: '-Dtest= {names}' } } }, /one argument/u],
		[{ verification: { lint: 'checkstyle' } }, /verification.lint must be an object/u],
		[{ gate: { final: 'verify' } }, /gate.final must name one make goal whose name starts with workflow-/u]
	])('refuses %j, and names the fault', (given, fault) => {
		expect(() => projectSettingsOf(given)).toThrow(fault);
	});
});
