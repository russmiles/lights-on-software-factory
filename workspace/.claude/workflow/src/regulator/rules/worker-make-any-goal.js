import { DEFAULT_PROJECT_SETTINGS } from '../../project/default-project-settings.js';
import { ownVerificationOf } from '../../project/verification-forms.js';
import { isWorker } from '../is-worker.js';

const workerMakeAnyGoalRuleOf = (settings) => ({
		id: 'worker-make-any-goal',
		decision: 'deny',
		appliesTo: isWorker,
		reason:
			`Run ${ownVerificationOf(settings)}, bare, from the project root. Every goal of the build tool writes something the whole tree shares, and the default goal reinstalls the dependencies. Where your task needs a build, report it as a blocker.`,
		matchSegment: (tokens) => tokens[0] === 'make'
	}),
	workerMakeAnyGoalRule = workerMakeAnyGoalRuleOf(DEFAULT_PROJECT_SETTINGS);

export { workerMakeAnyGoalRule, workerMakeAnyGoalRuleOf };
