const CLASS_LINE = /^\*\*Class\*\*\s*:\s*(.*)$/u,
	QUOTED = /`([^`]+)`/u,
	WORD = /^([^\s.,;:—-]+)/u,
	statedOf = (beside) => {
		const quoted = QUOTED.exec(beside),
			word = WORD.exec(beside.trim());

		return (quoted?.[1] ?? word?.[1] ?? '').trim();
	};

/**
 * The classes that one step body states, in the order of its lines.
 *
 * A body states its class on a line that starts with `**Class**:`, beside its
 * file lists. The class is the first backquoted word of that line, or, with no
 * backquote, its first word, so `**Class**: Undo` and
 * ``**Class**: `Undo` — a revert puts it right`` both state `Undo`. A line that
 * names the heading in the middle of a sentence states no class.
 *
 * The reader judges nothing: it answers each stated name as written, an empty
 * string for a line that names none, and an empty array for a body with no
 * class line. A plan check decides which of these is a fault.
 */
export const readStepClass = (stepBody) => stepBody.split('\n').flatMap((line) => {
	const stated = CLASS_LINE.exec(line);

	return stated === null ? [] : [statedOf(stated[1] ?? '')];
});
