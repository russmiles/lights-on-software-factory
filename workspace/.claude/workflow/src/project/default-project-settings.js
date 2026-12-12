/**
 * The verification a project gets when it names none: the factory's own,
 * `jest` and `eslint` over the files a worker names, and the two gate goals of
 * its makefile. A project without `.claude/workflow/project.json` runs on these.
 */
const DEFAULT_PROJECT_SETTINGS = Object.freeze({
	verification: Object.freeze({
		test: Object.freeze({ command: 'jest', scope: '{files}' }),
		lint: Object.freeze({ command: 'eslint', scope: '{files}' })
	}),
	gate: Object.freeze({ serial: 'workflow-serial-gate', final: 'workflow-final-gate' })
});

export { DEFAULT_PROJECT_SETTINGS };
