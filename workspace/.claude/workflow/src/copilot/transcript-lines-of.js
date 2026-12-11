const toolUseOf = (request) => ({ type: 'tool_use', id: request.toolCallId ?? '', name: request.name ?? '', input: request.arguments ?? {} }),
	userLineOf = ({ event, agentId }) => ({
		type: 'user',
		agentId,
		timestamp: event.timestamp,
		message: { role: 'user', content: event.data?.content ?? '' }
	}),
	assistantLineOf = ({ event, agentId }) => ({
		type: 'assistant',
		agentId,
		timestamp: event.timestamp,
		requestId: event.data?.requestId ?? '',
		message: {
			id: event.data?.messageId ?? '',
			role: 'assistant',
			model: event.data?.model ?? '',
			content: [
				...typeof event.data?.content === 'string' && event.data.content !== '' ? [{ type: 'text', text: event.data.content }] : [],
				...(event.data?.toolRequests ?? []).map(toolUseOf)
			],
			usage: { output_tokens: event.data?.outputTokens ?? 0, cache_read_input_tokens: 0 }
		}
	}),
	toolLineOf = ({ event, agentId }) => ({
		type: 'user',
		agentId,
		timestamp: event.timestamp,
		message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: event.data?.toolCallId ?? '', is_error: event.data?.success === false }] }
	}),
	LINES = {
		'user.message': userLineOf,
		'assistant.message': assistantLineOf,
		'tool.execution_complete': toolLineOf
	},
	withCacheReads = ({ lines, cacheReadTokens }) => {
		const last = lines.findLastIndex((line) => line.type === 'assistant');

		return last === -1
			? lines
			: lines.map((line, index) => index === last
				? { ...line, message: { ...line.message, usage: { ...line.message.usage, cache_read_input_tokens: cacheReadTokens } } }
				: line);
	};

/**
 * The transcript lines of one Copilot CLI session, in the shape a Claude Code
 * Workflow agent writes, so `record-progress.js` and `measure-run.js` read a
 * Copilot run unchanged.
 *
 * A `user.message` event is the prompt, a `user` line whose content is the
 * text, so the role of the agent reads off the head of its transcript. An
 * `assistant.message` event is an `assistant` line with its text, one
 * `tool_use` block for each tool it asks for, and its output tokens. A
 * `tool.execution_complete` event is a `user` line with one `tool_result`. Each
 * line keeps the timestamp of its event. No other event becomes a line.
 *
 * Copilot CLI states the cache reads of a session only once, in its usage
 * file, so `cacheReadTokens` goes on the last `assistant` line of the session.
 */
export const transcriptLinesOf = ({ events, agentId, cacheReadTokens = 0 }) => withCacheReads({
	lines: events.flatMap((event) => {
		const lineOf = LINES[event.type];

		return lineOf === undefined || typeof event.timestamp !== 'string' ? [] : [lineOf({ event, agentId })];
	}),
	cacheReadTokens
});
