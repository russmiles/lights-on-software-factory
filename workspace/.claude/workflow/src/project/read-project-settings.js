import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { DEFAULT_PROJECT_SETTINGS } from './default-project-settings.js';
import { projectSettingsOf } from './project-settings-of.js';

const PROJECT_SETTINGS_PATH = fileURLToPath(new URL('../../project.json', import.meta.url));

/**
 * Reads the project file, `.claude/workflow/project.json` beside the tooling,
 * where a project names its own verification commands. Without the file the
 * project runs on the factory's defaults, exactly as before the file existed.
 * @param {string} [path] the project file; the one beside the tooling when left out
 */
function readProjectSettings(path = PROJECT_SETTINGS_PATH) {
	if (!existsSync(path)) {
		return DEFAULT_PROJECT_SETTINGS;
	}
	let parsed;
	try {
		parsed = JSON.parse(readFileSync(path, 'utf8'));
	} catch (error) {
		throw new Error(`${path} is not JSON: ${error.message}`, { cause: error });
	}
	try {
		return projectSettingsOf(parsed);
	} catch (error) {
		throw new Error(`${path}: ${error.message}`, { cause: error });
	}
}

export { PROJECT_SETTINGS_PATH, readProjectSettings };
