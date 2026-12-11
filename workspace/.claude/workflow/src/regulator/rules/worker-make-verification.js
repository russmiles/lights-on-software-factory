import { DEFAULT_PROJECT_SETTINGS } from '../../project/default-project-settings.js';
import { ownVerificationOf } from '../../project/verification-forms.js';
import { isWorker } from '../is-worker.js';
import { makeGoalDenyRule } from '../make-goal-deny-rule.js';

const workerMakeVerificationRuleOf = (settings) => makeGoalDenyRule({
		id: 'worker-make-verification',
		appliesTo: isWorker,
		regex: /(^|-)(test|jest|lint|typecheck)(-|$)/,
		reason:
			`Run ${ownVerificationOf(settings)}, bare, from the project root. Report a red outside your own files and do not chase it. A gate agent proves the merged tree after your group, and it is not you.`
	}),
	workerMakeVerificationRule = workerMakeVerificationRuleOf(DEFAULT_PROJECT_SETTINGS);

export { workerMakeVerificationRule, workerMakeVerificationRuleOf };
