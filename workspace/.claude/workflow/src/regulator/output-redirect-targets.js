const HARMLESS_TARGETS = new Set(['/dev/null', '/dev/stdout', '/dev/stderr']),
	TARGET_END = new Set([' ', '\t', '\n', ';', '|', '&', '<', '>', '(', ')']),
	FD_DUPLICATE_RE = /^[0-9]+$|^-$/u,
	unquote = (word) => word.replace(/^(['"])(.*)\1$/su, '$2'),
	contextOf = (stack) => stack[stack.length - 1] ?? 'outside',
	readTarget = (command, from) => {
		let at = from,
			word = '',
			quote = null;
		while (at < command.length && (command[at] === ' ' || command[at] === '\t')) {
			at += 1;
		}
		while (at < command.length && (quote !== null || !TARGET_END.has(command[at]))) {
			const ch = command[at];
			if (quote === null && (ch === `'` || ch === '"')) {
				quote = ch;
			} else if (ch === quote) {
				quote = null;
			}
			word += ch;
			at += 1;
		}
		return { word: unquote(word), end: at };
	},
	redirectAt = (command, at) => {
		let next = at + 1;
		if (command[next] === '>' || command[next] === '|') {
			next += 1;
		}
		if (command[next] === '(') {
			return { target: null, end: next };
		}
		if (command[next] === '&') {
			const { word, end } = readTarget(command, next + 1);
			return { target: FD_DUPLICATE_RE.test(word) ? null : word, end };
		}
		const { word, end } = readTarget(command, next);
		return { target: word, end };
	},
	stepQuoted = (state, command) => {
		const ch = command[state.at],
			context = contextOf(state.stack);
		if (context === 'single') {
			if (ch === `'`) {
				state.stack.pop();
			}
			state.at += 1;
			return true;
		}
		if (context === 'double') {
			if (ch === '\\') {
				state.at += 2;
			} else if (ch === '$' && command[state.at + 1] === '(') {
				state.stack.push('subst');
				state.at += 2;
			} else {
				if (ch === '"') {
					state.stack.pop();
				}
				state.at += 1;
			}
			return true;
		}
		return false;
	},
	stepOpen = (state, command) => {
		const ch = command[state.at];
		if (ch === '\\') {
			state.at += 2;
		} else if (ch === `'`) {
			state.stack.push('single');
			state.at += 1;
		} else if (ch === '"') {
			state.stack.push('double');
			state.at += 1;
		} else if (ch === '$' && command[state.at + 1] === '(') {
			state.stack.push('subst');
			state.at += 2;
		} else if (ch === ')' && contextOf(state.stack) === 'subst') {
			state.stack.pop();
			state.at += 1;
		} else if (ch === '>') {
			const { target, end } = redirectAt(command, state.at);
			if (target !== null && !HARMLESS_TARGETS.has(target)) {
				state.targets.push(target);
			}
			state.at = end;
		} else {
			state.at += 1;
		}
	};

/**
 * The files a command redirects its output into, in the order it names them:
 * `> file`, `>> file`, `2> file`, `&> file`, `>| file` and `>& file`, outside
 * single and double quotes, inside a command substitution too. A duplicate of a
 * descriptor (`2>&1`, `>&2`) writes no file, and neither does `/dev/null`,
 * `/dev/stdout` or `/dev/stderr`, so none of them is listed. A redirect that
 * names no word is listed as the empty string, because the shell still opens
 * something. The scan reads characters, not tokens, so `echo a>b` is seen too.
 * @param {string} command the command as the agent sent it
 * @returns {string[]} the files it would write
 */
function outputRedirectTargets(command) {
	const state = { at: 0, stack: [], targets: [] };
	while (state.at < command.length) {
		if (!stepQuoted(state, command)) {
			stepOpen(state, command);
		}
	}
	return state.targets;
}

export { outputRedirectTargets };
