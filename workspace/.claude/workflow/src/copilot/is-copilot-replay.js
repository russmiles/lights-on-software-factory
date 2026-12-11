/**
 * Whether a hook event is Copilot CLI replaying a hook of Claude Code's
 * settings.
 *
 * Copilot CLI also runs the hooks of `.claude/settings.json` and
 * `.claude/settings.local.json`, with Claude Code's names, so without this
 * rule each factory hook would run twice under Copilot, and with the wrong
 * input. Copilot sets `COPILOT_CLI=1` for every hook it runs, and Claude Code
 * sends `transcript_path` with every event while Copilot does not. An event
 * is a replay only where both hold, so a Claude Code session that a Copilot
 * agent starts keeps its hooks.
 *
 * Under Copilot the factory's hooks run once, from `.github/hooks/factory.json`
 * through `bin/copilot-hook.js`.
 */
export const isCopilotReplay = ({ event, env }) =>
	env.COPILOT_CLI === '1' && (event === null || typeof event !== 'object' || !('transcript_path' in event));
