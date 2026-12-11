const FRONTMATTER = /^---\n([\s\S]*?)\n---\n/u;

/**
 * The frontmatter fields and the body of one Claude Code definition: an agent
 * of `.claude/agents/` or a command of `.claude/commands/`.
 *
 * The frontmatter is the block between the first two `---` lines; each line
 * `key: value` is one field, with the value as written. The body is the text
 * after the block, without the blank lines that lead it. A text with no block
 * throws an error that names `source`, because a definition with no
 * frontmatter states no name and no description to carry.
 */
export const frontmatterOf = ({ text, source }) => {
	const parts = FRONTMATTER.exec(text);

	if (parts === null) {
		throw new Error(`${source} states no frontmatter`);
	}
	return {
		fields: Object.fromEntries((parts[1] ?? '').split('\n').flatMap((line) => {
			const at = line.indexOf(':');

			return at === -1 ? [] : [[line.slice(0, at).trim(), line.slice(at + 1).trim()]];
		})),
		body: text.slice(parts[0].length).replace(/^\n+/u, '')
	};
};
