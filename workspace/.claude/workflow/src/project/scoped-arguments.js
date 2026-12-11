const FILE_EXTENSION_RE = /\.[a-z0-9]+$/iu,
	NAME_RE = /^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*(#[A-Za-z_$][\w$]*(\+[A-Za-z_$][\w$]*)*)?$/u,
	namesAFile = (argument) => !argument.startsWith('-') && (argument.includes('/') || FILE_EXTENSION_RE.test(argument)),
	namesATest = (argument) => NAME_RE.test(argument),
	checkerOf = (placeholder) => (placeholder === '{files}' ? namesAFile : namesATest),
	placeholderOf = (scope) => (scope.includes('{files}') ? '{files}' : '{names}');

/**
 * Says whether the arguments after a verification command keep the run to the
 * files or names a worker owns. A scope of `{files}` or `{names}` alone takes one
 * or more arguments, each a file or a name. A scope with text around the
 * placeholder, such as `-Dtest={names}`, takes exactly one argument of that form,
 * its files or names joined by commas. A wildcard is never a name: it widens the
 * run to tests nobody named.
 * @param {string} scope the scope of the verification, as the project file states it
 * @param {string[]} argumentList the arguments after the command
 */
function keepsToItsScope(scope, argumentList) {
	const placeholder = placeholderOf(scope),
		[prefix, suffix] = scope.split(placeholder),
		named = checkerOf(placeholder);
	if (prefix === '' && suffix === '') {
		return argumentList.length > 0 && argumentList.every(named);
	}
	if (argumentList.length !== 1) {
		return false;
	}
	const [argument] = argumentList;
	if (!argument.startsWith(prefix) || !argument.endsWith(suffix) || argument.length <= prefix.length + suffix.length) {
		return false;
	}
	return argument.slice(prefix.length, argument.length - suffix.length).split(',').every(named);
}

export { keepsToItsScope };
