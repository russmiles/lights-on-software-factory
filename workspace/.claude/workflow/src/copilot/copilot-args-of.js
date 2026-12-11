export const SECRET_VARIABLES = ['COPILOT_GITHUB_TOKEN', 'GH_TOKEN', 'GITHUB_TOKEN'];

/**
 * The arguments of one `copilot` process that runs one agent of a workflow.
 *
 * The process runs the custom agent of the role (`--agent`), answers in JSON
 * lines (`--output-format json`), and writes its usage to `usagePath`. It may
 * use every tool, because the hooks of `.github/hooks/factory.json` refuse what
 * the role may not run, as the regulator does under Claude Code. Copilot CLI
 * loads the hooks of a folder only where it trusts that folder, and a new
 * container trusts none, so each process trusts its working directory for
 * its own session (`--trust-folder`); without it, the hooks do not run. It asks the
 * user nothing and never updates itself during a run. The token variables are
 * removed from the environment of every shell it starts. With `resume`, the
 * process continues that session instead of starting one.
 */
export const copilotArgsOf = ({ prompt, agentType, usagePath, resume = '' }) => [
	'-p', prompt,
	'--agent', agentType,
	'--trust-folder',
	'--output-format', 'json',
	'--allow-all-tools',
	'--no-ask-user',
	'--no-auto-update',
	'--usage-output-file', usagePath,
	...resume === '' ? [] : ['--resume', resume],
	'--secret-env-vars', ...SECRET_VARIABLES
];
