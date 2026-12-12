const OWN = {
		test: { '{files}': 'your own test file', '{names}': 'your own test names' },
		lint: { '{files}': 'your own files', '{names}': 'your own names' }
	},
	ONE = { '{files}': 'file', '{names}': 'name' },
	placeholderOf = (scope) => (scope.includes('{files}') ? '{files}' : '{names}'),
	formOf = (spec, words) => `\`${spec.command} ${spec.scope.replace(placeholderOf(spec.scope), `<${words[placeholderOf(spec.scope)]}>`)}\``,
	namedSpecs = (settings) =>
		['test', 'lint'].filter((role) => settings.verification[role] !== null).map((role) => ({ role, spec: settings.verification[role] }));

/**
 * The project's verification commands as a worker is told them, for example
 * "`jest <your own test file>` and `eslint <your own files>`".
 * @param {{ verification: object }} settings
 */
function ownVerificationOf(settings) {
	return namedSpecs(settings).map(({ role, spec }) => formOf(spec, OWN[role])).join(' and ');
}

/**
 * The words with which a gate is told how to narrow a red suite to one file or
 * name, for example "run `jest <file>` or `eslint <file>` bare — both are yours".
 * @param {{ verification: object }} settings
 */
function narrowVerificationOf(settings) {
	const forms = namedSpecs(settings).map(({ spec }) => formOf(spec, ONE));
	return forms.length === 1 ? `run ${forms[0]} — it is yours` : `run ${forms.join(' or ')} bare — both are yours`;
}

export { narrowVerificationOf, ownVerificationOf };
