const TOOL_NAMES = { bash: 'Bash', edit: 'Edit', create: 'Write' },
	toolInputOf = (args) => {
		if (args === null || typeof args !== 'object') {
			return {};
		}
		const { path, ...rest } = args;

		return path === undefined ? { ...rest } : { ...rest, file_path: path };
	},
	roleOf = ({ event, env }) => {
		if (typeof event.agentType === 'string' && event.agentType !== '') {
			return { agent_type: event.agentType };
		}
		return typeof env.FACTORY_ROLE === 'string' && env.FACTORY_ROLE !== '' ? { agent_type: env.FACTORY_ROLE } : {};
	};

/**
 * The event of one Copilot CLI tool hook, in the shape the factory's hooks read
 * from Claude Code.
 *
 * Copilot sends `toolName` and `toolArgs`; the hooks read `tool_name` and
 * `tool_input`. The shell tool `bash` is `Bash`, `edit` is `Edit` and `create`
 * is `Write`, and any other tool keeps its name. Copilot names the edited file
 * `path`, and the lint hook reads `file_path`.
 *
 * The role is `agent_type`. Copilot states `agentType` only for a subagent, so
 * an agent the runner starts as its own process takes its role from
 * `FACTORY_ROLE`, which the runner sets for that process; `agentType` wins where
 * both are set. With neither, the event states no role, as for the main session
 * of Claude Code.
 */
export const claudeEventOf = ({ event, env }) => ({
	session_id: event.sessionId,
	cwd: event.cwd,
	tool_name: TOOL_NAMES[event.toolName] ?? event.toolName,
	tool_input: toolInputOf(event.toolArgs),
	...roleOf({ event, env })
});
