import { describe, expect, test } from '@jest/globals';
import { keepsToItsScope } from '../../src/project/scoped-arguments.js';

describe('keepsToItsScope', () => {
	test.each([
		['{files}', ['tests/a.test.js']],
		['{files}', ['src/a.js', 'src/b.js']],
		['{names}', ['OrderServiceTests']],
		['{names}', ['OrderServiceTests', 'org.example.OrderTests#savesAnOrder']],
		['-Dtest={names}', ['-Dtest=InvoiceControllerTests']],
		['-Dtest={names}', ['-Dtest=InvoiceControllerTests,OrderValidatorTests#refusesAnEmptyOrder']],
		['--files={files}', ['--files=src/a.py,src/b.py']]
	])('the scope %s keeps to the files or names in %j', (scope, argumentList) => {
		expect(keepsToItsScope(scope, argumentList)).toBe(true);
	});

	test.each([
		['{files}', []],
		['{files}', ['src']],
		['{files}', ['--all']],
		['{names}', ['*']],
		['{names}', ['Order*']],
		['-Dtest={names}', []],
		['-Dtest={names}', ['-Dtest=']],
		['-Dtest={names}', ['-Dtest=*']],
		['-Dtest={names}', ['-Dtest=*Tests']],
		['-Dtest={names}', ['-Dtest=OrderServiceTests,']],
		['-Dtest={names}', ['-Dtest=OrderServiceTests', '-DskipTests=false']],
		['-Dtest={names}', ['-Dtest=OrderServiceTests', 'verify']],
		['-Dtest={names}', ['verify']],
		['-Dtest={names}', ['-Dtest=!OrderServiceTests']]
	])('the scope %s does not keep to %j, which widens the run or names nothing', (scope, argumentList) => {
		expect(keepsToItsScope(scope, argumentList)).toBe(false);
	});
});
