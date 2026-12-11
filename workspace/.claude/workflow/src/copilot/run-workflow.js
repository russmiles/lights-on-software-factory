import vm from 'node:vm';

const settledOf = (thunk) => Promise.resolve().then(thunk).catch(() => null);

/**
 * Run the text of one generated workflow script outside the Workflow tool, with
 * the `agent()` given, and answer what the script returns.
 *
 * The script is the same file `/execute` hands the Workflow tool, so a run
 * under Copilot CLI has the same groups, gates, rework, barrier, check and
 * ceiling as a run under Claude Code. Its body runs as the body of one async
 * function in a context of its own that holds `agent`, `parallel`, `log` and
 * `phase`, as the Workflow tool provides them. `parallel` waits for every
 * thunk and answers `null` for a thunk that throws, as the Workflow tool does.
 */
export const runWorkflow = ({ scriptText, agent, log, phase = () => {} }) =>
	new vm.Script(`(async () => {\n${scriptText.replace('export const meta', 'const meta')}\n})()`)
		.runInNewContext({ agent, log, phase, parallel: (thunks) => Promise.all(thunks.map(settledOf)) });
