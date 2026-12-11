import { describe, expect, test } from '@jest/globals';

import { globMatches } from '../../src/generator/glob-matches.js';

const matches = (glob, path) => globMatches({ glob, path });

describe('a glob of the paths selector', () => {
	test('matches every path under a directory with a trailing **', () => {
		expect([matches('src/**', 'src/a.js'), matches('src/**', 'src/a/b/c.js'), matches('src/**', 'tests/a.js')]).toEqual([true, true, false]);
	});

	test('matches a file at any depth with **/, also at no depth', () => {
		expect([matches('src/**/*.js', 'src/a.js'), matches('src/**/*.js', 'src/x/y/a.js'), matches('src/**/*.js', 'src/a.ts')]).toEqual([true, true, false]);
	});

	test('keeps * and ? inside one directory', () => {
		expect([matches('src/*.js', 'src/a.js'), matches('src/*.js', 'src/x/a.js'), matches('src/?.js', 'src/a.js'), matches('src/?.js', 'src/ab.js')])
			.toEqual([true, false, true, false]);
	});

	test('matches the whole path, and a dot is no wildcard', () => {
		expect([matches('src/a.js', 'src/a.js'), matches('src/a.js', 'src/aXjs'), matches('a.js', 'src/a.js')]).toEqual([true, false, false]);
	});

	test('reads a leading ./ as no part of the path', () => {
		expect([matches('./src/**', 'src/a.js'), matches('src/**', './src/a.js')]).toEqual([true, true]);
	});
});
