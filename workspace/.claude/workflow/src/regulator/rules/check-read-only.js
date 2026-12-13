import { keepsToItsScope } from '../../project/scoped-arguments.js';

const READERS = new Set([
		'[',
		'[[',
		'basename',
		'cat',
		'cd',
		'cksum',
		'cmp',
		'comm',
		'cut',
		'diff',
		'dirname',
		'echo',
		'false',
		'file',
		'fold',
		'grep',
		'head',
		'jq',
		'ls',
		'md5sum',
		'nl',
		'od',
		'paste',
		'printf',
		'pwd',
		'readlink',
		'realpath',
		'sha256sum',
		'shasum',
		'stat',
		'strings',
		'tail',
		'test',
		'tr',
		'true',
		'uniq',
		'wc',
		'which',
		'xxd'
	]),
	GIT_READS = new Set(['blame', 'cat-file', 'describe', 'diff', 'grep', 'log', 'ls-files', 'ls-tree', 'merge-base', 'rev-parse', 'shortlog', 'show', 'status']),
	FACTORY_READERS = new Set(['.claude/workflow/bin/validate-plan.js', '.claude/workflow/bin/floor-of.js']),
	FIND_ACTIONS = new Set(['-delete', '-exec', '-execdir', '-ok', '-okdir', '-fls', '-fprint', '-fprint0', '-fprintf']),
	gitSubcommandAt = (tokens) => {
		let at = 1;
		while (at < tokens.length && (tokens[at] === '--no-pager' || tokens[at] === '-C' || tokens[at] === '-c')) {
			at += tokens[at] === '--no-pager' ? 1 : 2;
		}
		return at;
	},
	readsWithGit = (tokens) => {
		const at = gitSubcommandAt(tokens),
			subcommand = tokens[at],
			rest = tokens.slice(at + 1);
		if (rest.some((token) => token.startsWith('--output') || token === '--ext-diff')) {
			return false;
		}
		return GIT_READS.has(subcommand) || (subcommand === 'stash' && (rest[0] === 'list' || rest[0] === 'show'));
	},
	readsWithSort = (tokens) => !tokens.slice(1).some((token) => token === '-o' || token.startsWith('--output') || /^-[a-zA-Z]*o/u.test(token)),
	readsWithFind = (tokens) => !tokens.slice(1).some((token) => FIND_ACTIONS.has(token)),
	readsWithNode = (tokens) => tokens.length >= 2 && FACTORY_READERS.has(tokens[1].replace(/^\.\//u, '')),
	readsWithCommand = (tokens) => tokens[1] === '-v',
	runsOneTest = (settings, tokens) => {
		const spec = settings.verification.test;
		if (spec === null) {
			return false;
		}
		const words = spec.command.split(/\s+/u);
		return words.every((word, at) => tokens[at] === word) && keepsToItsScope(spec.scope, tokens.slice(words.length));
	},
	readsOnly = (settings, tokens) => {
		const [head] = tokens;
		if (head === undefined) {
			return true;
		}
		if (READERS.has(head)) {
			return true;
		}
		const readers = { git: readsWithGit, sort: readsWithSort, find: readsWithFind, node: readsWithNode, command: readsWithCommand };
		if (Object.hasOwn(readers, head)) {
			return readers[head](tokens);
		}
		return runsOneTest(settings, tokens);
	},
	checkReadOnlyRuleOf = (settings) => ({
		id: 'check-read-only',
		decision: 'deny',
		appliesTo: (context) => context.agentType === 'workflow-check',
		reason: (command) =>
			`A check agent reads, and writes nothing, so its shell runs only what reads: git's read-only forms (\`git status\`, \`git diff\`, \`git log\`, \`git show\`), the project's test command over one test file or name, \`node .claude/workflow/bin/validate-plan.js\`, \`node .claude/workflow/bin/floor-of.js\`, and commands that only print, such as \`cat\`, \`grep\`, \`head\`, \`tail\`, \`ls\`, \`wc\` and \`diff\`. \`${command}\` is none of these. Read part of a file with your read tool, or with \`grep -n\`; never with \`sed\` or \`awk\`, which can write. State what you found in your answer.`,
		matchSegment: (tokens) => !readsOnly(settings, tokens)
	});

/**
 * Keeps the shell of a check agent to commands that read. A check answers whether
 * each claim of a run is true, and repairs nothing, so the only commands it runs
 * are the ones its definition names (git's read-only forms, the project's test
 * command over one test file or name, the plan validator and the floor reader)
 * and commands that only print. Every other command is refused, whatever a wider
 * rule allows: `cp`, `mv`, `rm`, `tee` and `touch` write; `sed` and `awk` can
 * write from their scripts; `node -e` runs anything. A list of what may run is
 * kept, not a list of what may not, because a new way to write is not on any
 * list until someone finds it.
 * @param {{ verification: object }} settings the project's settings
 */
export { checkReadOnlyRuleOf };
