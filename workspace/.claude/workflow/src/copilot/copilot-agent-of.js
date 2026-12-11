const FRONTMATTER = /^---\n([\s\S]*?)\n---\n/u,
	TOOLS = { Bash: 'shell', Read: 'read', Edit: 'edit', Write: 'edit', Grep: 'search', Glob: 'search' },
	CARRIED_KEYS = ['name', 'description'],
	NOTES = [
		{
			applies: ({ fields }) => fields.permissionMode !== undefined,
			note: ({ fields }) => `Claude Code starts this role with \`permissionMode: ${fields.permissionMode}\`. Copilot CLI has no such field: the runner starts the agent with its tools allowed, and the regulator still decides every shell command.`
		},
		{
			applies: ({ body }) => /maximum timeout|`1800000`/u.test(body),
			note: () => 'The shell tool of Copilot CLI takes no timeout in milliseconds. Run each command in the foreground and wait for it to end; the runner bounds the whole agent instead of one call.'
		},
		{
			applies: ({ body }) => /`Read` with\s+`offset` and `limit`/u.test(body),
			note: () => 'Where this text says `Read` with `offset` and `limit`, use the `view` tool with a `view_range`.'
		},
		{
			applies: () => true,
			note: () => 'Your answer is still the record, and nothing else is. The runner asks for it as one JSON object, the last thing you write, and names its fields in your prompt.'
		}
	],
	fieldsOf = (header) => Object.fromEntries(header.split('\n').flatMap((line) => {
		const at = line.indexOf(':');

		return at === -1 ? [] : [[line.slice(0, at).trim(), line.slice(at + 1).trim()]];
	})),
	toolsOf = (stated) => [...new Set((stated ?? '').split(',').map((tool) => tool.trim()).filter((tool) => tool !== '').map((tool) => TOOLS[tool] ?? tool))],
	headerOf = (fields) => [
		'---',
		...CARRIED_KEYS.filter((key) => fields[key] !== undefined).map((key) => `${key}: ${fields[key]}`),
		...fields.tools === undefined ? [] : [`tools: [${toolsOf(fields.tools).join(', ')}]`],
		...fields.effort === undefined ? [] : [`reasoning-effort: ${fields.effort}`],
		'---'
	].join('\n');

/**
 * The text of one Copilot CLI custom agent, generated from the Claude Code
 * agent definition of the same role, so the two harnesses read one source.
 *
 * The frontmatter carries `name` and `description` as they are. `tools` maps
 * each Claude Code tool to the Copilot CLI tool that does its work (`Bash` is
 * `shell`, `Read` is `read`, `Edit` and `Write` are `edit`, `Grep` and `Glob`
 * are `search`), and `effort` becomes `reasoning-effort`. Any other key has no
 * Copilot field and is left out.
 *
 * The body is the Claude Code body, word for word, after one section that
 * names each instruction that does not carry over to Copilot CLI and what
 * stands in for it there. `NOTES` states the rules: each note applies where its
 * source says the thing it concerns, so a new difference is a new entry there
 * and a test.
 *
 * `source` is the path of the definition, named in the line that says the file
 * is generated.
 */
export const copilotAgentOf = ({ text, source }) => {
	const parts = FRONTMATTER.exec(text);

	if (parts === null) {
		throw new Error(`${source} states no frontmatter`);
	}
	const fields = fieldsOf(parts[1] ?? ''),
		body = text.slice(parts[0].length).replace(/^\n+/u, ''),
		notes = NOTES.filter((one) => one.applies({ fields, body })).map((one) => `- ${one.note({ fields, body })}`);

	return [
		headerOf(fields),
		'',
		`<!-- Generated from ${source} by .claude/workflow/bin/generate-copilot.js. Edit the source and run it again. -->`,
		'',
		'## Under Copilot CLI',
		'',
		...notes,
		'',
		body
	].join('\n');
};
