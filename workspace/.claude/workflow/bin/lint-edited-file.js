import { readFileSync } from 'node:fs';
import process from 'node:process';
import { isCopilotReplay } from '../src/copilot/is-copilot-replay.js';
import { EslintRunner } from '../src/lint/eslint-runner.js';
import { LintEditedFile } from '../src/lint/lint-edited-file.js';

const main = () => {
	let payload;
	try {
		payload = JSON.parse(readFileSync(0, 'utf8'));
	} catch {
		process.stderr.write('lint-edited-file: invalid JSON on stdin\n');
		process.exit(1);
	}
	if (isCopilotReplay({ event: payload, env: process.env })) {
		process.exit(0);
	}
	const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
	const lintEditedFile = new LintEditedFile({ projectDir, eslintRunner: new EslintRunner(projectDir) });
	const decision = lintEditedFile.decide(payload);
	if (decision) {
		process.stdout.write(JSON.stringify(decision));
	}
	process.exit(0);
};

main();
