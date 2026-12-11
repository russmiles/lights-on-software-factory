import { describe, expect, test } from '@jest/globals';

import { frontmatterOf } from '../../src/copilot/frontmatter-of.js';

describe('the frontmatter of a Claude Code definition', () => {
	test('answers each field as written, and the body without its leading blank lines', () => {
		expect(frontmatterOf({ text: '---\nname: role\ndescription: Does a: thing\n---\n\n\nThe body.\n', source: 'a.md' }))
			.toEqual({ fields: { name: 'role', description: 'Does a: thing' }, body: 'The body.\n' });
	});

	test('throws an error that names the source for a text with no frontmatter', () => {
		expect(() => frontmatterOf({ text: 'The body.\n', source: '.claude/commands/a.md' })).toThrow('.claude/commands/a.md states no frontmatter');
	});
});
