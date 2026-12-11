import { keepsToItsScope } from '../../project/scoped-arguments.js';
import { ownVerificationOf } from '../../project/verification-forms.js';
import { isWorker } from '../is-worker.js';
import { isWorkflowAgent } from '../is-workflow-agent.js';

const BUILT_IN_COMMANDS = ['jest', 'eslint'],
	tokensOf = (command) => command.split(/\s+/u),
	startsWith = (tokens, prefix) => tokens.length >= prefix.length && prefix.every((token, at) => tokens[at] === token),
	namedSpecs = (settings) =>
		['test', 'lint']
			.map((role) => settings.verification[role])
			.filter((spec) => spec !== null && !BUILT_IN_COMMANDS.includes(spec.command)),
	specOf = (specs, tokens) => specs.find((spec) => startsWith(tokens, tokensOf(spec.command))),
	argumentsAfter = (spec, tokens) => tokens.slice(tokensOf(spec.command).length),
	keepsToIts = (spec, tokens) => keepsToItsScope(spec.scope, argumentsAfter(spec, tokens)),

	workerProjectVerificationRuleOf = (settings) => {
		const specs = namedSpecs(settings);
		return {
			id: 'worker-project-verification',
			decision: 'deny',
			appliesTo: isWorker,
			reason: `Run ${ownVerificationOf(settings)}, exactly in that form, from the project root, with only your own files or test names in it. A wider run, a wildcard or another flag reads sibling workers' files; the whole suite is the gate's job.`,
			matchSegment: (tokens) => {
				const spec = specOf(specs, tokens);
				return spec !== undefined && !keepsToIts(spec, tokens);
			}
		};
	},

	projectVerificationRuleOf = (settings) => {
		const specs = namedSpecs(settings);
		return {
			id: 'project-verification',
			decision: 'allow',
			appliesTo: isWorkflowAgent,
			matchSegment: (tokens) => {
				const spec = specOf(specs, tokens);
				return spec !== undefined && keepsToIts(spec, tokens);
			}
		};
	},

	hasProjectVerification = (settings) => namedSpecs(settings).length > 0;

/**
 * The rules for the verification commands a project names in its project file,
 * beside the factory's own `jest` and `eslint`, which keep their own rules. A
 * workflow agent may run a named command over named files or test names, as the
 * scope states; a worker that widens the run is refused. A project that names
 * only `jest` and `eslint` gets neither rule, so its rule set is unchanged.
 */
export { hasProjectVerification, projectVerificationRuleOf, workerProjectVerificationRuleOf };
