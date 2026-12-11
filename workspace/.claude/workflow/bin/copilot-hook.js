import { readFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { claudeEventOf } from '../src/copilot/claude-event-of.js';
import { copilotAnswerOf } from '../src/copilot/copilot-answer-of.js';
import { EslintRunner } from '../src/lint/eslint-runner.js';
import { LintEditedFile } from '../src/lint/lint-edited-file.js';
import { loadRules } from '../src/regulator/load-rules.js';
import { regulate } from './regulate.js';

const USAGE = 'copilot-hook: name the event, pre or post, for example: node .claude/workflow/bin/copilot-hook.js pre',
	PROJECT_DIR = fileURLToPath(new URL('../../..', import.meta.url)).replace(/\/$/u, ''),
	preAnswerOf = async (event) => copilotAnswerOf(regulate(event, await loadRules(undefined))),
	postAnswerOf = (event) => new LintEditedFile({ projectDir: PROJECT_DIR, eslintRunner: new EslintRunner(PROJECT_DIR) }).decide(event) ?? null,
	answerOf = async ({ kind, input, env }) => {
		if (kind !== 'pre' && kind !== 'post') {
			return { error: USAGE, status: 1 };
		}
		let parsed;

		try {
			parsed = JSON.parse(input);
		} catch {
			return { error: 'copilot-hook: invalid JSON on stdin', status: 1 };
		}
		const event = claudeEventOf({ event: parsed ?? {}, env }),
			answer = kind === 'pre' ? await preAnswerOf(event) : postAnswerOf(event);

		return { out: answer === null ? '' : JSON.stringify(answer), status: 0 };
	};

const main = async () => {
	const { out = '', error = '', status } = await answerOf({ kind: process.argv[2], input: readFileSync(0, 'utf8'), env: process.env });

	process.stdout.write(out);
	if (error !== '') {
		process.stderr.write(`${error}\n`);
	}
	process.exit(status);
};

if (import.meta.url === `file://${process.argv[1]}`) {
	main();
}

export { answerOf };
