import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The eslint of one project, as the lint hook calls it: whether it is
 * installed under `node_modules/.bin`, and `--fix` over one file, answering
 * the exit code and the whole output. Both hook entries share it, so Claude
 * Code and Copilot CLI lint a file the same way.
 */
export const EslintRunner = function (projectDir) {
	const eslintPath = join(projectDir, 'node_modules', '.bin', 'eslint');
	const isInstalled = () => existsSync(eslintPath);
	const fix = (filePath) => {
		const result = spawnSync(eslintPath, ['--fix', filePath], { cwd: projectDir, encoding: 'utf8' });
		return { exitCode: result.status ?? 1, output: `${result.stdout ?? ''}${result.stderr ?? ''}` };
	};
	Object.freeze(Object.assign(this, { isInstalled, fix }));
};
