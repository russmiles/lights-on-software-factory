import { describe, test, expect } from '@jest/globals';
import { outputRedirectTargets } from '../../src/regulator/output-redirect-targets.js';

describe('outputRedirectTargets', () => {
	test.each([
		['echo x > src/a.txt', ['src/a.txt']],
		['echo x >src/a.txt', ['src/a.txt']],
		['echo x>src/a.txt', ['src/a.txt']],
		['printf x >> pom.xml', ['pom.xml']],
		['git diff 2> errors.log', ['errors.log']],
		['git diff &> all.log', ['all.log']],
		['git diff >| a.patch', ['a.patch']],
		['git diff >& a.patch', ['a.patch']],
		['git diff > "a file.patch"', ['a file.patch']],
		[`git diff > 'a.patch'`, ['a.patch']],
		['cat a > b; cat c >> d', ['b', 'd']],
		['git status | cat > out.txt', ['out.txt']],
		['echo "$(git diff > a.patch)"', ['a.patch']],
		['echo $(cat a > b)', ['b']]
	])('lists the file that %s writes', (command, targets) => {
		expect(outputRedirectTargets(command)).toEqual(targets);
	});

	test.each([
		['git status'],
		['git diff 2> /dev/null'],
		['git diff > /dev/null 2>&1'],
		['git diff 2>&1 | head -40'],
		['echo warning >&2'],
		['echo x 1>/dev/stderr'],
		['grep -n "a > b" src/a.js'],
		[`grep -n '->' src/a.js`],
		['git log --format="%h > %s"'],
		['echo a \\> b'],
		['cat < input.txt']
	])('lists nothing for %s, which writes no file', (command) => {
		expect(outputRedirectTargets(command)).toEqual([]);
	});

	test('lists a redirect that names no word, because the shell still opens something', () => {
		expect(outputRedirectTargets('git diff >')).toEqual(['']);
	});
});
