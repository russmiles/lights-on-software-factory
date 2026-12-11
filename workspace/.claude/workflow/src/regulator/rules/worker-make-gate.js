import { DEFAULT_PROJECT_SETTINGS } from '../../project/default-project-settings.js';
import { ownVerificationOf } from '../../project/verification-forms.js';
import { isWorker } from '../is-worker.js';
import { makeGoalDenyRule } from '../make-goal-deny-rule.js';

const workerMakeGateRuleOf = (settings) => makeGoalDenyRule({
		id: 'worker-make-gate',
		appliesTo: isWorker,
		regex: /(^|-)gate$/,
		reason:
			`Run ${ownVerificationOf(settings)}, bare, from the project root. Put anything a gate must know into your report. No form of a gate goal is yours, so do not write this one again in another shape.`
	}),
	workerMakeGateRule = workerMakeGateRuleOf(DEFAULT_PROJECT_SETTINGS);

export { workerMakeGateRule, workerMakeGateRuleOf };
