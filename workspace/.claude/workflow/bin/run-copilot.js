import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';

import { SECRET_VARIABLES } from '../src/copilot/copilot-args-of.js';
import { makeAgent } from '../src/copilot/make-agent.js';
import { runWorkflow } from '../src/copilot/run-workflow.js';

const BIN = import.meta.dirname,
	USAGE = 'run-copilot: name the plan whose script to run, for example: node .claude/workflow/bin/run-copilot.js plans/a-plan.md',
	messageOf = (thrown) => thrown instanceof Error ? thrown.message : String(thrown),
	scriptPathOf = (planPath) => join(dirname(planPath), `${basename(planPath, '.md')}.workflow.mjs`),
	runDirectoryOf = (env) => join(
		env.COPILOT_HOME ?? join(homedir(), '.copilot'),
		'factory-runs',
		`cp_${new Date().toISOString().replace(/[:.]/gu, '-')}`
	),
	withoutSecrets = (env) => Object.fromEntries(Object.entries(env).filter(([name]) => !SECRET_VARIABLES.includes(name))),
	launchWith = (command) => ({ args, env }) => new Promise((resolve) => {
		const child = spawn(command, args, { env, stdio: ['ignore', 'pipe', 'pipe'] }),
			out = [];

		child.stdout.on('data', (chunk) => out.push(chunk));
		child.on('error', () => resolve({ stdout: '', code: 1 }));
		child.on('close', (code) => resolve({ stdout: Buffer.concat(out).toString('utf8'), code: code ?? 1 }));
	}),
	toolOf = ({ name, args, env }) => {
		const ran = spawnSync(process.execPath, [join(BIN, name), ...args], { encoding: 'utf8', env });

		return `${ran.stdout}${ran.stderr}`.trimEnd();
	},
	outcomeOf = (answered) => answered?.halted ? 'halted' : 'completed';

/**
 * Run the generated workflow script of one plan under Copilot CLI, and answer
 * the exit status.
 *
 * `generate-workflow.js` writes the script first, as for Claude Code. Each
 * agent is one `copilot` process (`make-agent.js`); `FACTORY_COPILOT` names
 * another command to start in place of `copilot`. The run writes its transcript
 * directory under `$COPILOT_HOME/factory-runs/` (`~/.copilot` when it is not
 * set), records progress with `record-progress.js` each time an agent ends,
 * and at the end states the outcome with `--ended`, then prints what
 * `show-progress.js` and `measure-run.js` answer. Only the `copilot` processes
 * receive the token variables.
 *
 * A run whose script returns `halted` ends `halted`, a script that throws ends
 * `stopped` with what it threw, and any other run ends `completed`. The status
 * is 0 for a completed run and 1 otherwise.
 */
export const runCopilot = async ({ planPath, env = process.env, write = (line) => process.stdout.write(`${line}\n`) }) => {
	const scriptPath = scriptPathOf(planPath);

	if (!existsSync(scriptPath)) {
		write(`${scriptPath} is absent: run node .claude/workflow/bin/generate-workflow.js --runner copilot ${planPath} first`);
		return 1;
	}
	const directory = runDirectoryOf(env),
		quiet = withoutSecrets(env),
		record = (extra = []) => write(toolOf({ name: 'record-progress.js', args: [planPath, directory, ...extra], env: quiet }));

	mkdirSync(directory, { recursive: true });
	write(`Copilot run of ${planPath}: ${directory}`);
	const agent = makeAgent({
		directory,
		launch: launchWith(env.FACTORY_COPILOT ?? 'copilot'),
		env,
		newId: () => randomBytes(8).toString('hex'),
		settled: () => record()
	});
	const ended = await runWorkflow({ scriptText: readFileSync(scriptPath, 'utf8'), agent, log: write, phase: (title) => write(`== ${title}`) })
		.then((answered) => ['--ended', outcomeOf(answered)], (thrown) => ['--ended', 'stopped', '--said', messageOf(thrown)]);

	record(ended);
	write(toolOf({ name: 'show-progress.js', args: [planPath], env: quiet }));
	write(toolOf({ name: 'measure-run.js', args: [directory], env: quiet }));
	return ended[1] === 'completed' ? 0 : 1;
};

const main = async () => {
	const [planPath] = process.argv.slice(2);

	if (planPath === undefined) {
		process.stderr.write(`${USAGE}\n`);
		process.exit(1);
	}
	process.exit(await runCopilot({ planPath }));
};

if (import.meta.url === `file://${process.argv[1]}`) {
	await main();
}
