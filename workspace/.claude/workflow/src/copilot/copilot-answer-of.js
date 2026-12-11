const decisionOf = (stdout) => {
	try {
		return JSON.parse(stdout).hookSpecificOutput ?? null;
	} catch {
		return null;
	}
};

/**
 * The answer of the regulator, in the shape a Copilot CLI `preToolUse` hook
 * prints.
 *
 * The regulator answers Claude Code's shape: `hookSpecificOutput` with a
 * `permissionDecision` and its reason on stdout, or exit code 2 and a reason on
 * stderr. Copilot reads `permissionDecision` and `permissionDecisionReason` at
 * the top level. A decision passes as it is, so a deny keeps its reason word
 * for word; exit code 2 is a deny with the stderr text as its reason. An answer
 * with no decision is `null`: the hook prints nothing, and Copilot goes on.
 */
export const copilotAnswerOf = ({ exitCode, stdout = '', stderr = '' }) => {
	if (exitCode === 2) {
		return { permissionDecision: 'deny', permissionDecisionReason: stderr.trim() };
	}
	const decision = decisionOf(stdout);

	return decision === null || typeof decision.permissionDecision !== 'string'
		? null
		: { permissionDecision: decision.permissionDecision, permissionDecisionReason: decision.permissionDecisionReason ?? '' };
};
