import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';

import { copilotAgentOf } from '../src/copilot/copilot-agent-of.js';
import { copilotSkillOf } from '../src/copilot/copilot-skill-of.js';
import { streamsOf } from '../src/generator/streams-of.js';

const USAGE = 'generate-copilot: run it from the project root, for example: node .claude/workflow/bin/generate-copilot.js [--check]',
	CHECK = '--check',
	AGENTS_FROM = join('.claude', 'agents'),
	AGENTS_TO = join('.github', 'agents'),
	COMMANDS_FROM = join('.claude', 'commands'),
	SKILLS_TO = join('.github', 'skills'),
	messageOf = (thrown) => thrown instanceof Error ? thrown.message : String(thrown),
	markdownIn = ({ root, directory }) => readdirSync(join(root, directory)).filter((file) => file.endsWith('.md')).toSorted(),
	agentsOf = (root) => markdownIn({ root, directory: AGENTS_FROM }).map((file) => {
		const source = join(AGENTS_FROM, file);

		return { path: join(AGENTS_TO, file.replace(/\.md$/u, '.agent.md')), text: copilotAgentOf({ text: readFileSync(join(root, source), 'utf8'), source }) };
	}),
	skillsOf = (root) => existsSync(join(root, COMMANDS_FROM))
		? markdownIn({ root, directory: COMMANDS_FROM }).map((file) => {
			const source = join(COMMANDS_FROM, file),
				name = file.replace(/\.md$/u, '');

			return { path: join(SKILLS_TO, name, 'SKILL.md'), text: copilotSkillOf({ name, text: readFileSync(join(root, source), 'utf8'), source }) };
		})
		: [],
	plannedOf = (root) => [...agentsOf(root), ...skillsOf(root)],
	staleOf = ({ root, planned }) => planned.filter(({ path, text }) => !existsSync(join(root, path)) || readFileSync(join(root, path), 'utf8') !== text),
	writtenOf = ({ root, planned }) => {
		planned.forEach(({ path, text }) => {
			mkdirSync(dirname(join(root, path)), { recursive: true });
			writeFileSync(join(root, path), text);
		});
		return { out: planned.map(({ path }) => path).join('\n'), error: '', status: 0 };
	},
	checkedOf = ({ root, planned }) => {
		const stale = staleOf({ root, planned });

		return stale.length === 0
			? { out: `${planned.length} Copilot CLI files agree with their sources`, error: '', status: 0 }
			: { out: '', error: stale.map(({ path }) => `${path} differs from what its source generates; run generate-copilot.js`).join('\n'), status: 1 };
	},
	answerOf = ({ given, root }) => {
		if (given.some((one) => one !== CHECK)) {
			return { out: '', error: USAGE, status: 1 };
		}
		try {
			const planned = plannedOf(root);

			return given.includes(CHECK) ? checkedOf({ root, planned }) : writtenOf({ root, planned });
		} catch (thrown) {
			return { out: '', error: messageOf(thrown), status: 1 };
		}
	};

const main = () => {
	const { stdout, stderr, status } = streamsOf(answerOf({ given: process.argv.slice(2), root: process.cwd() }));

	process.stdout.write(stdout);
	process.stderr.write(stderr);
	process.exit(status);
};

if (import.meta.url === `file://${process.argv[1]}`) {
	main();
}

export { answerOf };
