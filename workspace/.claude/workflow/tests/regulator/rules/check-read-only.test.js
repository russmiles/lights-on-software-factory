import { describe, test, expect } from '@jest/globals';
import { DEFAULT_PROJECT_SETTINGS } from '../../../src/project/default-project-settings.js';
import { checkReadOnlyRuleOf } from '../../../src/regulator/rules/check-read-only.js';

const MAVEN_SETTINGS = {
		verification: { test: { command: './mvnw -q -o test', scope: '-Dtest={names}' }, lint: null },
		gate: DEFAULT_PROJECT_SETTINGS.gate
	},
	defaultRule = checkReadOnlyRuleOf(DEFAULT_PROJECT_SETTINGS),
	mavenRule = checkReadOnlyRuleOf(MAVEN_SETTINGS),
	tokensOf = (command) => command.split(' ');

describe('checkReadOnlyRuleOf', () => {
	test('denies, with a reason that names what a check may run', () => {
		expect(defaultRule.decision).toBe('deny');
		expect(defaultRule.reason('rm a.js')).toMatch(/git diff/u);
		expect(defaultRule.reason('rm a.js')).toMatch(/validate-plan\.js/u);
	});

	test('names the command it refuses in its reason', () => {
		expect(defaultRule.reason('sed -i s/a/b/ a.js')).toMatch(/sed -i s\/a\/b\/ a\.js/u);
	});

	test('applies to a check agent', () => {
		expect(defaultRule.appliesTo({ agentType: 'workflow-check' })).toBe(true);
	});

	test.each([['workflow-worker'], ['workflow-gate'], ['general-purpose'], [undefined]])(
		'does not apply to %s, which answers by the rule of its own role',
		(agentType) => {
			expect(defaultRule.appliesTo({ agentType })).toBe(false);
		}
	);

	test.each([
		['git status --short'],
		['git diff -- src/a.js'],
		['git -C /w diff --stat'],
		['git --no-pager log --oneline -5'],
		['git show HEAD:src/a.js'],
		['git blame src/a.js'],
		['git ls-files src'],
		['git stash list'],
		['cat src/a.js'],
		['grep -rn findOwners src'],
		['head -40 src/a.js'],
		['tail -20 src/a.js'],
		['ls -la src'],
		['wc -l src/a.js'],
		['diff src/a.js src/b.js'],
		['sort src/a.txt'],
		['find src -name *.java'],
		['command -v jest'],
		['node .claude/workflow/bin/validate-plan.js plans/a.md'],
		['node ./.claude/workflow/bin/floor-of.js src/a.js src/b.js'],
		['jest tests/a.test.js']
	])('does not match %s, which reads and writes nothing', (command) => {
		expect(defaultRule.matchSegment(tokensOf(command))).toBe(false);
	});

	test('does not match an empty segment', () => {
		expect(defaultRule.matchSegment([])).toBe(false);
	});

	test.each([
		['cp a.js src/b.js'],
		['mv a.js b.js'],
		['rm src/a.js'],
		['rmdir src'],
		['mkdir src/b'],
		['touch src/a.js'],
		['tee src/a.js'],
		['chmod 000 src/a.js'],
		['ln -s a b'],
		['sed -n 1,20p src/a.js'],
		['sed -i s/a/b/ src/a.js'],
		['awk {print} src/a.js'],
		['perl -pi -e s/a/b/ src/a.js'],
		['python3 -c open(1)'],
		['node -e require("fs").writeFileSync("a","")'],
		['node src/a.js'],
		['git rm src/a.js'],
		['git mv a.js b.js'],
		['git apply a.patch'],
		['git checkout -- src'],
		['git stash'],
		['git diff --output=a.patch'],
		['git diff --ext-diff'],
		['sort -o a.txt b.txt'],
		['sort --output=a.txt b.txt'],
		['find src -delete'],
		['find src -exec rm {} ;'],
		['xargs rm'],
		['env rm a.js'],
		['jest'],
		['make workflow-serial-gate']
	])('matches %s, which writes, can write, or runs what no check needs', (command) => {
		expect(defaultRule.matchSegment(tokensOf(command))).toBe(true);
	});

	describe('for a project that names its own test command', () => {
		test.each([['./mvnw -q -o test -Dtest=OwnerControllerTests'], ['./mvnw -q -o test -Dtest=OwnerControllerTests,PetControllerTests']])(
			'does not match %s, the test command over named tests',
			(command) => {
				expect(mavenRule.matchSegment(tokensOf(command))).toBe(false);
			}
		);

		test.each([['./mvnw -q -o test'], ['./mvnw -q -o test -Dtest=*'], ['./mvnw -q -o verify'], ['./mvnw clean'], ['jest tests/a.test.js']])(
			'matches %s, which is not the test command over named tests',
			(command) => {
				expect(mavenRule.matchSegment(tokensOf(command))).toBe(true);
			}
		);
	});
});
