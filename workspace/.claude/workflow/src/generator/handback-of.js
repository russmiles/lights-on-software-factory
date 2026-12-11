import { rankOfClass } from './decision-classes.js';
import { floorOfPath } from './floor-of-path.js';
import { isMarker } from './marker-use-faults.js';
import { readStepFiles } from './read-step-files.js';

const RECEIVES = {
		Undo: ['The result. A revert puts it right.'],
		Repair: [
			'The result, and a choice story:',
			'',
			'- **Chose:**',
			'- **Over:**',
			'- **Because:**',
			'- **Commits us to:**'
		],
		Migrate: [
			'At least two real options, each viable, each with what it commits to, or one option stated as forced, with the constraint that forces it. The person accountable chooses, on the record.',
			'',
			'- **Option 1:**',
			'  - **Commits us to:**',
			'- **Option 2:**',
			'  - **Commits us to:**',
			'- **Chosen by, and why:**'
		],
		Answer: [
			'Evidence and challenge, with no recommendation and no ranking. Label every claim observed, inferred, asked or unknown. A person with standing to answer for it writes the decision and what it commits to.',
			'',
			'- **Evidence:**',
			'- **Challenges** (what would make the decision wrong):',
			'- **Decision, and what it commits us to** (a person with standing writes this):'
		]
	},
	writesOf = (body) => {
		const answer = readStepFiles(body);

		return 'absentHeadings' in answer ? [] : answer.files;
	},
	floorLinesOf = ({ body, boundaryMap, transientDir }) => {
		const floors = boundaryMap === null || boundaryMap === undefined
				? []
				: writesOf(body).filter((path) => !isMarker({ path, transientDir })).flatMap((path) => {
					const entry = floorOfPath({ path, entries: boundaryMap.entries });

					return entry === null ? [] : [{ path, entry }];
				}),
			highest = floors.reduce((top, one) => top === null || rankOfClass(one.entry.floor) > rankOfClass(top.entry.floor) ? one : top, null);

		if (highest === null) {
			return ['**Floor**: no entry of the boundary map floors the files of this step; the plan states its class.'];
		}
		const { entry, path } = highest;

		return [
			`- **Floor**: \`${entry.floor}\`, set by ${boundaryMap.path} entry ${entry.at} (paths ${entry.select.paths.map((glob) => `"${glob}"`).join(', ')}) for \`${path}\`.`,
			...entry.put_right === undefined ? [] : [`- **Put right**: ${entry.put_right}`],
			...entry.answerer === undefined ? [] : [`- **Answerer**: ${entry.answerer}`]
		];
	},
	whyLineOf = ({ held, ceiling }) => held.heldFor === 'above'
		? `**Held because**: its class, \`${held.stepClass}\`, is above the ceiling of this run, \`${ceiling.name}\`.`
		: `**Held because**: it waits for step ${held.heldFor}, which is held.`,
	stepBlockOf = ({ held, step, ceiling, boundaryMap, transientDir }) => [
		`## Step ${held.step}: ${step?.title ?? ''}`.trimEnd(),
		'',
		`**Class**: \`${held.stepClass}\``,
		'',
		...floorLinesOf({ body: step?.body ?? '', boundaryMap, transientDir }),
		'',
		whyLineOf({ held, ceiling }),
		'',
		`### What a person receives at ${held.stepClass}`,
		'',
		...RECEIVES[held.stepClass] ?? RECEIVES.Repair,
		'',
		'### The step, as the plan states it',
		'',
		step?.body ?? '(the plan states no body for this step)',
		''
	].join('\n');

/**
 * The text of the handback of one run: one block for each step the run holds.
 *
 * A held step is not sent to an agent, so the handback is where a person
 * receives it. Each block states what Decision4 (section 7) asks for at the
 * class of the step: the step, its class, the floor that set it (the entry of
 * the boundary map, with its put-right and its answerer, where the map floors a
 * file of the step), why the run held it, and the empty shape of what a person
 * answers at that class, under the step as the plan states it. It is a place
 * to receive the step, never the answer of an agent.
 *
 * The text names the ceiling and its reason, so a reader sees what the run was
 * allowed to close alone.
 */
export const handbackOf = ({ planPath, ceiling, held, steps, boundaryMap, transientDir }) => [
	`# Handback: ${planPath}`,
	'',
	`The ceiling of this run is \`${ceiling.name}\`: ${ceiling.reason}. The run closed only the steps at or under it, and held ${held.length} step(s) for a person. Decision4, by Habitat Thinking (CC BY 4.0): https://github.com/Habitat-Thinking/decision4/blob/v1.0.1/DECISION4.md`,
	'',
	...held.map((one) => stepBlockOf({ held: one, step: steps.find((stated) => stated.step === one.step), ceiling, boundaryMap, transientDir }))
].join('\n');
