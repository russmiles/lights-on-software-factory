const CEILING_LINE = /^\*\*Ceiling\*\*\s*:\s*(.*)$/u,
	FENCE = /^\s*```/u,
	QUOTED = /^`([^`]*)`/u,
	WORD = /^([^\s.,;:—-]+)/u,
	LEAD = /^[\s—–\-:;,.]+/u,
	statedOf = (beside) => {
		const text = beside.trim(),
			token = QUOTED.exec(text) ?? WORD.exec(text),
			name = (token?.[1] ?? '').trim();

		return { name, reason: text.slice(token?.[0].length ?? 0).replace(LEAD, '').trim() };
	};

/**
 * The ceilings a plan states, in the order of its lines.
 *
 * A plan raises the ceiling of its runs above Undo on one line that starts
 * with `**Ceiling**:`, outside a fenced block: the class first, backquoted or
 * bare, then its reason, as in ``**Ceiling**: `Repair` — the team reviews each
 * run before it merges``. The reader answers each line as `{ name, reason }`,
 * with the name as written and the reason without the dash or the colon that
 * leads it. It judges nothing: `ceiling-faults.js` does.
 */
export const readPlanCeiling = (planText) => {
	let open = false;

	return planText.split('\n').flatMap((line) => {
		if (FENCE.test(line)) {
			open = !open;
			return [];
		}
		const stated = open ? null : CEILING_LINE.exec(line);

		return stated === null ? [] : [statedOf(stated[1] ?? '')];
	});
};
