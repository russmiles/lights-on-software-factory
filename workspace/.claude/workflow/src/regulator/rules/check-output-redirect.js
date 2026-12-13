import { outputRedirectTargets } from '../output-redirect-targets.js';

const checkOutputRedirectRule = {
	id: 'check-output-redirect',
	decision: 'deny',
	appliesTo: (context) => context.agentType === 'workflow-check',
	reason: (command) =>
		`A check agent writes no file, and \`${command}\` sends output into one (${outputRedirectTargets(command).join(', ')}). Run the command without the redirect and read what it prints; \`2> /dev/null\` and \`2>&1\` are allowed. State what you found in your answer.`,
	matchRaw: (command) => outputRedirectTargets(command).length > 0
};

/**
 * Refuses a check agent any command that redirects output into a file. The rules
 * read a command's tokens with its redirects already removed, so a command a
 * check may run, such as `git diff`, would otherwise write `git diff > a.patch`
 * unseen. This rule reads the command as sent, so the redirect is what it judges.
 */
export { checkOutputRedirectRule };
