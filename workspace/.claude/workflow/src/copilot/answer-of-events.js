const FENCE = /^```(?:json)?\s*\n([\s\S]*?)\n```\s*$/u,
	parsedOf = (text) => {
		try {
			return JSON.parse(text);
		} catch {
			return undefined;
		}
	},
	objectIn = (text) => {
		const trimmed = text.trim(),
			fenced = FENCE.exec(trimmed)?.[1] ?? trimmed,
			whole = parsedOf(fenced);

		if (whole !== undefined) {
			return whole;
		}
		const from = fenced.indexOf('{'),
			to = fenced.lastIndexOf('}');

		return from === -1 || to < from ? undefined : parsedOf(fenced.slice(from, to + 1));
	};

/**
 * What one Copilot CLI session answered, read from the events it wrote with
 * `--output-format json`.
 *
 * The answer is the content of the last `assistant.message` event that holds
 * any text. `value` is the JSON value that text holds: the whole text, the text
 * of one fenced block, or the text from its first `{` to its last `}`; it is
 * `undefined` where none of them parses. `sessionId` is the session id the
 * closing `result` event states, so a correction can resume the same session.
 */
export const answerOfEvents = (events) => {
	const text = events
			.filter((event) => event.type === 'assistant.message' && typeof event.data?.content === 'string' && event.data.content.trim() !== '')
			.at(-1)?.data.content ?? '',
		sessionId = events.find((event) => event.type === 'result')?.sessionId ?? '';

	return { text, value: text === '' ? undefined : objectIn(text), sessionId };
};
