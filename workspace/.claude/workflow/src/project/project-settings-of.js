import { DEFAULT_PROJECT_SETTINGS } from './default-project-settings.js';

const PLACEHOLDERS = ['{files}', '{names}'],
	GATE_PREFIX = 'workflow-',
	placeholdersIn = (scope) => PLACEHOLDERS.filter((placeholder) => scope.includes(placeholder)),
	isOneLine = (text) => typeof text === 'string' && text.trim() !== '' && !/\s{2,}|\n/u.test(text.trim()),
	verificationFaults = (role, spec) => {
		if (spec === null) {
			return role === 'test' ? ['verification.test cannot be null: a project names how a worker runs its own tests'] : [];
		}
		if (typeof spec !== 'object' || Array.isArray(spec)) {
			return [`verification.${role} must be an object with a command and a scope`];
		}
		const faults = [];
		if (!isOneLine(spec.command)) {
			faults.push(`verification.${role}.command must be one command line, for example "./mvnw -q -o test"`);
		}
		if (typeof spec.scope !== 'string' || placeholdersIn(spec.scope).length !== 1 || spec.scope.split(placeholdersIn(spec.scope)[0]).length !== 2) {
			faults.push(`verification.${role}.scope must hold {files} or {names} exactly once, for example "{files}" or "-Dtest={names}"`);
		} else if (/\s/u.test(spec.scope)) {
			faults.push(`verification.${role}.scope must be one argument, with no space in it`);
		}
		return faults;
	},
	gateFaults = (gate) =>
		['serial', 'final'].flatMap((goal) =>
			(typeof gate[goal] === 'string' && gate[goal].startsWith(GATE_PREFIX) && !/\s/u.test(gate[goal])
				? []
				: [`gate.${goal} must name one make goal whose name starts with ${GATE_PREFIX}`])),
	withDefaults = (given) => ({
		verification: {
			test: given.verification && 'test' in given.verification ? given.verification.test : DEFAULT_PROJECT_SETTINGS.verification.test,
			lint: given.verification && 'lint' in given.verification ? given.verification.lint : DEFAULT_PROJECT_SETTINGS.verification.lint
		},
		gate: { ...DEFAULT_PROJECT_SETTINGS.gate, ...given.gate }
	}),
	trimmed = (spec) => (spec === null ? null : { command: spec.command.trim(), scope: spec.scope });

/**
 * Reads the verification a project names, over the factory's defaults: a key
 * the project leaves out keeps its default, and `"lint": null` says the project
 * has no lint. Throws with every fault named, because a regulator that guessed
 * would allow or refuse the wrong command.
 * @param {unknown} given the parsed project file
 * @returns {{ verification: { test: { command: string, scope: string }, lint: { command: string, scope: string } | null }, gate: { serial: string, final: string } }}
 */
function projectSettingsOf(given) {
	if (given === null || typeof given !== 'object' || Array.isArray(given)) {
		throw new Error('the project file must hold one JSON object');
	}
	const settings = withDefaults(given),
		faults = [
			...verificationFaults('test', settings.verification.test),
			...verificationFaults('lint', settings.verification.lint),
			...gateFaults(settings.gate)
		];
	if (faults.length > 0) {
		throw new Error(`the project file is not usable: ${faults.join('; ')}`);
	}
	return {
		verification: { test: trimmed(settings.verification.test), lint: trimmed(settings.verification.lint) },
		gate: { serial: settings.gate.serial, final: settings.gate.final }
	};
}

export { projectSettingsOf };
