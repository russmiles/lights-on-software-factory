import { frontmatterOf } from './frontmatter-of.js';

const NOTES = [
	{
		applies: (body) => body.includes('AskUserQuestion'),
		note: 'Where this text says AskUserQuestion, ask with the `ask_user` tool of Copilot CLI, in the same rounds and with the same choices.'
	},
	{
		applies: (body) => /`Workflow` tool|Workflow tool/u.test(body),
		note: 'Copilot CLI has no `Workflow` tool. Generate the run with `node .claude/workflow/bin/generate-workflow.js --runner copilot plans/<plan>.md` and start the script it prints with `node`: it runs the same groups, gates, barrier and check, one `copilot` process for each agent, and `COPILOT.md` states what differs.'
	},
	{
		applies: (body) => body.includes('/loop'),
		note: 'Copilot CLI has no `/loop` and no Workflow transcript directory. The Copilot runner records each answer with `record-progress.js` as the agent ends, so no poll is needed; `resumeFromRunId` does not exist, and a restart is the same new script, as in Claude Code.'
	}
];

/**
 * The text of one Copilot CLI skill, generated from the Claude Code command of
 * the same name, so `/impact-analysis`, `/plan-execution`, `/execute` and
 * `/regulator` read one source in both harnesses.
 *
 * Copilot CLI makes every skill a slash command, and a skill of `.github/skills/`
 * wins over the command of `.claude/commands/` with the same name, so the
 * generated skill is what `/<name>` runs there. `$ARGUMENTS` means the same in
 * both. The frontmatter carries the name of the command and its description;
 * an `argument-hint` has no skill field, so the description names the argument,
 * and the description is quoted, because a colon inside it is YAML syntax.
 *
 * The body is the body of the command, word for word, after one section that
 * names each instruction that does not carry over to Copilot CLI and what
 * stands in for it there. `NOTES` states the rules; each applies where the
 * command says what it concerns.
 */
export const copilotSkillOf = ({ name, text, source }) => {
	const { fields, body } = frontmatterOf({ text, source }),
		hint = fields['argument-hint'],
		description = `${fields.description ?? name}${hint === undefined ? '' : ` (argument: ${hint})`}`,
		notes = NOTES.filter((one) => one.applies(body)).map((one) => `- ${one.note}`);

	return [
		'---',
		`name: ${name}`,
		`description: ${JSON.stringify(description)}`,
		'---',
		'',
		`<!-- Generated from ${source} by .claude/workflow/bin/generate-copilot.js. Edit the source and run it again. -->`,
		'',
		...notes.length === 0 ? [] : ['## Under Copilot CLI', '', ...notes, ''],
		body
	].join('\n');
};
