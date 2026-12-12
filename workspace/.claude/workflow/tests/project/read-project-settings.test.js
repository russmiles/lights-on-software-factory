import { describe, expect, test } from '@jest/globals';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PROJECT_SETTINGS } from '../../src/project/default-project-settings.js';
import { PROJECT_SETTINGS_PATH, readProjectSettings } from '../../src/project/read-project-settings.js';

const fixture = (name) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

describe('readProjectSettings', () => {
	test('reads the project file beside the tooling, at .claude/workflow/project.json', () => {
		expect(PROJECT_SETTINGS_PATH).toMatch(/\.claude\/workflow\/project\.json$/u);
	});

	test('a project without the file runs on the defaults', () => {
		expect(readProjectSettings(fixture('absent.json'))).toBe(DEFAULT_PROJECT_SETTINGS);
	});

	test('reads a Maven project file', () => {
		expect(readProjectSettings(fixture('maven-project.json')).verification).toEqual({
			test: { command: './mvnw -q -o test', scope: '-Dtest={names}' },
			lint: null
		});
	});

	test('names the file when it is not JSON', () => {
		expect(() => readProjectSettings(fixture('not-json.json'))).toThrow(/not-json\.json is not JSON/u);
	});

	test('names the file and the fault when the file is not usable', () => {
		expect(() => readProjectSettings(fixture('broken-project.json'))).toThrow(/broken-project\.json: .*verification.test.scope/u);
	});
});
