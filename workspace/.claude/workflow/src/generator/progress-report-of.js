import { completedStepsOf } from './completed-steps-of.js';

const ANSWERS = ['held', 'notHeld', 'notProvable'],
	WORST_FIRST = ['notHeld', 'notProvable', 'held'],
	DATE_LENGTH = 10,
	dateOf = (at) => at.slice(0, DATE_LENGTH),
	lastWorkerOf = ({ lines, step }) => lines
		.flatMap((line, index) => line.agentType === 'workflow-worker' && line.step === step ? [{ index, line }] : [])
		.at(-1) ?? null,
	isClaimOf = ({ line, step }) => line.agentType === 'workflow-check' && line.step === step && line.event.kind === 'claim',
	lastClaimsOf = ({ lines, step }) => {
		const run = lines.findLast((line) => isClaimOf({ line, step }))?.run;

		return lines.flatMap((line) => line.run === run && isClaimOf({ line, step }) ? [line.event] : []);
	},
	worstOf = (claims) => claims.reduce((worst, claim) => worst === null
		|| WORST_FIRST.indexOf(claim.answer) <= WORST_FIRST.indexOf(worst.answer) ? claim : worst, null),
	lastFaultsOf = (lines) => lines
		.flatMap((line) => line.agentType === 'workflow-check' && line.event.kind === 'planFaults'
			? [{ run: line.run, event: line.event }]
			: []).at(-1) ?? null,
	sentOf = ({ lines, step }) => lines
		.flatMap((line) => line.event.kind === 'runStarted' && line.event.groups.some((group) => group.steps.includes(step))
			? [{ run: line.run, at: line.at }]
			: []).at(-1) ?? null,
	groupInRunOf = ({ lines, run, step }) => lines
		.flatMap((line) => line.run === run && line.event.kind === 'runStarted' ? [line.event.groups] : [])
		.at(-1)
		?.find((group) => group.steps.includes(step))?.name ?? null,
	gatePartOf = ({ lines, step, worker }) => {
		const group = groupInRunOf({ lines, run: worker.run, step }),
			verdict = lines.flatMap((line) => line.agentType === 'workflow-gate'
				&& line.run === worker.run
				&& line.group === group
				? [line.event.green]
				: []).at(-1),
			named = group === null ? 'gate' : `gate ${group}`;

		if (verdict === undefined) {
			return `${named}: no verdict yet`;
		}
		return `${named} ${verdict ? 'green' : 'red'}`;
	},
	checkPartOf = (claim) => {
		if (claim === null) {
			return [];
		}
		return [`check ${claim.answer}${claim.repair === undefined ? '' : ` (${claim.repair})`}`];
	},
	lastAtOf = ({ lines, step }) => lines
		.flatMap((line) => 'step' in line && line.step === step ? [line.at] : [])
		.at(-1) ?? sentOf({ lines, step })?.at ?? '',
	headingOf = ({ steps, step, at }) => {
		const title = steps.find((one) => one.step === step)?.title ?? '';

		return `### Step ${step} — ${title === '' ? '' : `${title} `}(${dateOf(at)})`;
	},
	filesLineOf = (worker) => worker.event.filesWritten.length === 0
		? []
		: [`**Files**: ${worker.event.filesWritten.map((path) => `\`${path}\``).join(', ')}`],
	evidenceLinesOf = (claims) => claims
		.filter((claim) => claim.answer !== 'held')
		.flatMap((claim) => [
			`**Check**: ${claim.evidence}`,
			...claim.inspect === undefined ? [] : [`**See it**: ${claim.inspect}`]
		]),
	answeredLinesOf = ({ lines, step, worker, complete }) => {
		const claims = lastClaimsOf({ lines, step }),
			claim = worstOf(claims);

		return [
			[
				complete ? '**Done**' : '**Not done**',
				gatePartOf({ lines, step, worker }),
				...checkPartOf(claim)
			].join(' · '),
			`- ${worker.event.summary}`,
			...filesLineOf(worker),
			...evidenceLinesOf(claims)
		];
	},
	silentLineOf = ({ lines, step }) => {
		const sent = sentOf({ lines, step });

		return sent === null
			? '**Not done** — no run has sent it.'
			: `**Not done** — sent in ${sent.run} and answered nothing.`;
	},
	heldReasonOf = (one) => one.heldFor === 'above'
		? `class ${one.stepClass}, above the ceiling of the run`
		: `class ${one.stepClass}, waits for ${one.heldFor}, which is held`,
	heldLineOf = ({ one, handback }) => `**Held for a person** — ${heldReasonOf(one)}; see ${handback}`,
	stepBlockOf = ({ lines, steps, step, complete, held, handback }) => {
		const worker = lastWorkerOf({ lines, step }),
			kept = held.find((one) => one.step === step);

		if (kept !== undefined && !complete) {
			return [headingOf({ steps, step, at: lastAtOf({ lines, step }) }), heldLineOf({ one: kept, handback })].join('\n');
		}
		return [
			headingOf({ steps, step, at: lastAtOf({ lines, step }) }),
			...worker === null
				? [silentLineOf({ lines, step })]
				: answeredLinesOf({ lines, step, worker: worker.line, complete })
		].join('\n');
	},
	groupBlockOf = ({ lines, steps, group, complete, held, handback }) => [
		`Group ${group.name}`,
		group.steps
			.map((step) => stepBlockOf({ lines, steps, step, complete: complete.includes(step), held, handback }))
			.join('\n\n')
	].join('\n'),
	heldBlockOf = ({ held, handback }) => held.length === 0
		? []
		: [[`Held for a person, not failed (handback: ${handback}):`, ...held.map((one) => `- ${one.step}: ${heldReasonOf(one)}`)].join('\n')],
	claimsBlockOf = (lines) => {
		const claims = [...new Set(lines.flatMap((line) => line.agentType === 'workflow-check' && line.step !== undefined
			? [line.step]
			: []))].flatMap((step) => lastClaimsOf({ lines, step }));

		if (claims.length === 0) {
			return [];
		}
		return [`Claims: ${ANSWERS.map((answer) => `${claims.filter((claim) => claim.answer === answer).length} ${answer}`).join(', ')}`];
	},
	faultLineOf = ({ fault, steps }) =>
		`- ${fault}${steps === undefined || steps.length === 0 ? '' : ` (${steps.join(', ')})`}`,
	faultsBlockOf = (lines) => {
		const found = lastFaultsOf(lines);

		if (found === null || found.event.faults.length === 0) {
			return [];
		}
		return [[
			`Plan faults, as the check of ${found.run} found them:`,
			...found.event.faults.map(faultLineOf)
		].join('\n')];
	};

/**
 * The human-readable report of one progress artefact.
 *
 * The status of each step comes from the artefact alone, and the completeness
 * rule of `completedStepsOf` is the one that answers `Done`. The report and the
 * generator therefore agree about what the next run sends.
 *
 * The title of a step comes from the plan by number, and a step the plan states
 * no heading for shows its number alone. The full step set and the grouping
 * come from the plan sidecar, so a group that no later run sent again keeps its
 * place and its steps.
 *
 * `held` states the steps a run holds back for a person, as `held-steps-of.js`
 * answers them. A held step that is not complete shows as held, never as not
 * done: no run failed it, and no run will send it. The report lists the held
 * steps in their own block, apart from the steps a run failed, names the
 * handback beside the plan, and leaves them out of what the next run sends.
 *
 * The check may answer a step with more than one claim. The claims of a step
 * are those of the last run whose check answered it, and an earlier run's
 * answers about that step are spent. The step line shows the worst of them —
 * `notHeld`, then `notProvable`, then `held` — the step states the evidence of
 * each claim that is not held, and the count holds every one of them. A held
 * claim written after a `notProvable` one therefore never hides it.
 *
 * Every figure is composed from the lines the report counted, and the function
 * reads no file.
 */
export const progressReportOf = ({ planPath, lines, steps, groups, held = [] }) => {
	const all = groups.flatMap((group) => group.steps),
		complete = completedStepsOf(lines).filter((step) => all.includes(step)),
		kept = held.filter((one) => all.includes(one.step) && !complete.includes(one.step)),
		handback = planPath.replace(/\.md$/u, '.handback.md'),
		sends = all.filter((step) => !complete.includes(step) && !kept.some((one) => one.step === step));

	return [
		`${planPath} — ${complete.length} of ${all.length} steps complete${kept.length === 0 ? '' : `, ${kept.length} held for a person`}`,
		...groups.map((group) => groupBlockOf({ lines, steps, group, complete, held: kept, handback })),
		...heldBlockOf({ held: kept, handback }),
		...claimsBlockOf(lines),
		...faultsBlockOf(lines),
		`The next run sends: ${sends.length === 0 ? 'nothing' : sends.join(', ')}`
	].join('\n\n');
};
