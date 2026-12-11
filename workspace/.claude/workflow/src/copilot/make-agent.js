import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { answerOfEvents } from './answer-of-events.js';
import { copilotArgsOf } from './copilot-args-of.js';
import { schemaFaults } from './schema-faults.js';
import { transcriptLinesOf } from './transcript-lines-of.js';

const CORRECTIONS = 2,
	eventsOf = (stdout) => stdout.split('\n').flatMap((line) => {
		try {
			const event = JSON.parse(line);

			return typeof event === 'object' && event !== null ? [event] : [];
		} catch {
			return [];
		}
	}),
	cacheReadsOf = (path) => {
		try {
			return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8'))?.tokenDetails?.cache_read?.tokenCount ?? 0 : 0;
		} catch {
			return 0;
		}
	},
	askedOf = ({ prompt, schema }) => schema === undefined
		? prompt
		: `${prompt}\n\nAnswer with ONE JSON object and nothing else: no prose before or after it, and no code fence around it. It follows this JSON Schema:\n\n${JSON.stringify(schema)}`,
	correctionOf = (faults) => `Your answer does not follow the JSON Schema:\n\n${faults.map((fault) => `- ${fault}`).join('\n')}\n\nAnswer again with the one JSON object alone. Do no other work.`,
	faultsOf = ({ answer, schema }) => {
		if (schema === undefined) {
			return [];
		}
		return answer.value === undefined ? ['the answer holds no JSON object'] : schemaFaults({ schema, value: answer.value });
	};

/**
 * The `agent()` of a workflow script, run by Copilot CLI: one `copilot`
 * process for each agent, with the role in `FACTORY_ROLE`, so the hooks know
 * which rules apply.
 *
 * Each agent leaves what a Claude Code Workflow agent leaves in `directory`,
 * so `record-progress.js` and `measure-run.js` read the run unchanged: a
 * `started` line and then a `result` or `failed` line in `journal.jsonl`,
 * `agent-<id>.meta.json` with the agent type, and `agent-<id>.jsonl` with its
 * transcript (`transcript-lines-of.js`).
 *
 * The prompt asks for one JSON object that follows the schema of the call.
 * Where the answer breaks the schema, the same session is resumed with the
 * faults, at most twice. An answer that still breaks it, or a process that
 * answers nothing, is a `failed` line and a `null` answer, which the script
 * starts again, as it does for a Claude Code agent that dies. `launch` starts
 * one process and resolves to what it wrote and its exit code; `settled` runs
 * after each agent ends, so progress is recorded while the run goes on.
 */
export const makeAgent = ({ directory, launch, env, newId, settled = () => {} }) => async (prompt, options = {}) => {
	const agentId = newId(),
		key = `copilot:${agentId}`,
		agentType = options.agentType ?? '',
		journal = (line) => appendFileSync(join(directory, 'journal.jsonl'), `${JSON.stringify(line)}\n`),
		transcript = (lines) => appendFileSync(join(directory, `agent-${agentId}.jsonl`), lines.map((line) => `${JSON.stringify(line)}\n`).join('')),
		ask = async ({ text, resume, round }) => {
			const usagePath = join(directory, `agent-${agentId}.usage-${round}.json`),
				ran = await launch({ args: copilotArgsOf({ prompt: text, agentType, usagePath, resume }), env: { ...env, FACTORY_ROLE: agentType } }),
				events = eventsOf(ran.stdout);

			transcript(transcriptLinesOf({ events, agentId, cacheReadTokens: cacheReadsOf(usagePath) }));
			return answerOfEvents(events);
		},
		ended = (line, value) => {
			journal(line);
			settled();
			return value;
		};

	writeFileSync(join(directory, `agent-${agentId}.meta.json`), JSON.stringify({ agentType, description: options.label ?? '', workflowPhase: options.phase ?? '', runner: 'copilot' }));
	journal({ type: 'started', key, agentId, label: options.label ?? '', phase: options.phase ?? '' });

	let answer = await ask({ text: askedOf({ prompt, schema: options.schema }), resume: '', round: 0 }),
		faults = faultsOf({ answer, schema: options.schema }),
		round = 0;

	while (faults.length > 0 && round < CORRECTIONS && answer.sessionId !== '') {
		round += 1;
		answer = await ask({ text: correctionOf(faults), resume: answer.sessionId, round });
		faults = faultsOf({ answer, schema: options.schema });
	}
	if (answer.text === '' || faults.length > 0) {
		return ended({ type: 'failed', key, agentId, error: answer.text === '' ? 'the agent answered nothing' : faults.join('; ') }, null);
	}
	const result = options.schema === undefined ? answer.text : answer.value;

	return ended({ type: 'result', key, agentId, result }, result);
};
