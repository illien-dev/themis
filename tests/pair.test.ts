import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { mainFile, pairOf, siblingOf } from '../hooks/pair.ts';

const DIR = join(tmpdir(), 'themis-pair');

test('the state of a pair follows from the two texts', () => {
  const cases: [string | null, string | null, string, string | null][] = [
    [null, null, 'none', null],
    ['a\n', null, 'single', null],
    [null, 'a\n', 'single', null],
    ['@AGENTS.md\n', 'a\n', 'linked', 'AGENTS.md'],
    ['@AGENTS.md\n\n- Use plan mode for migrations.\n', 'a\n', 'linked', 'AGENTS.md'],
    ['@./AGENTS.md\r\n', 'a\r\n', 'linked', 'AGENTS.md'],
    ['a\n', '@CLAUDE.md\n', 'linked', 'CLAUDE.md'],
    ['a\n', '@CLAUDE.md\n\nRead `CLAUDE.md` before any work.\n', 'linked', 'CLAUDE.md'],
    ['a\n', 'a\n', 'copies', null],
    ['a\n', 'b\n', 'differ', null],
    ['a\r\nb\r\n', 'a\nb', 'copies', null], // a checkout can change the line endings of one of them
    ['', 'a\n', 'broken', null], // the tools that read the empty one get nothing
    ['a\n', ' \n', 'broken', null],
    ['@AGENTS.md\n', '', 'broken', null],
    ['', '', 'none', null],
    ['see `@AGENTS.md`\n', 'a\n', 'differ', null], // a code span does not import
    ['@AGENTS.md\n', null, 'broken', null],
    [null, '@CLAUDE.md\n', 'broken', null],
    ['@AGENTS.md\n', '@CLAUDE.md\n', 'broken', null],
    ['@AGENTS.md\n', '@CLAUDE.md\n\nRead `CLAUDE.md` before any work: it holds the project rules.\n', 'broken', null],
    ['# Rules\n\n@AGENTS.md\n', '# Rules\n\n@CLAUDE.md\n', 'broken', null],
    ['@AGENTS.md\n', 'a\n@CLAUDE.md\n', 'linked', 'AGENTS.md'], // they reference each other, but one has the text
  ];
  for (const [claude, agents, state, main] of cases) {
    assert.deepEqual(pairOf(DIR, claude, agents), { state, main }, JSON.stringify([claude, agents]));
  }
});

test('main_file: AGENTS.md unless the option says otherwise', () => {
  const before = process.env['CLAUDE_PLUGIN_OPTION_MAIN_FILE'];
  const at = (v: string): string => { process.env['CLAUDE_PLUGIN_OPTION_MAIN_FILE'] = v; return mainFile(); };
  try {
    delete process.env['CLAUDE_PLUGIN_OPTION_MAIN_FILE'];
    assert.equal(mainFile(), 'AGENTS.md');
    for (const v of ['', 'AGENTS.md', 'agents.md', 'something else']) assert.equal(at(v), 'AGENTS.md', v);
    for (const v of ['CLAUDE.md', 'claude.md', ' Claude.md ']) assert.equal(at(v), 'CLAUDE.md', v);
    for (const v of ['off', 'OFF', 'false', 'none', 'no']) assert.equal(at(v), 'off', v);
    assert.equal(siblingOf(join(DIR, 'CLAUDE.md')), null); // off, from the last value
  } finally {
    if (before === undefined) delete process.env['CLAUDE_PLUGIN_OPTION_MAIN_FILE']; else process.env['CLAUDE_PLUGIN_OPTION_MAIN_FILE'] = before;
  }
});

test('CLAUDE.md and AGENTS.md are siblings, except in the managed directories; other files have none', () => {
  assert.equal(siblingOf(join(DIR, 'CLAUDE.md')), join(DIR, 'AGENTS.md'));
  assert.equal(siblingOf(join(DIR, 'agents.md')), join(DIR, 'CLAUDE.md'));
  assert.equal(siblingOf(join(DIR, 'CLAUDE.local.md')), null);
  assert.equal(siblingOf(join(DIR, 'README.md')), null);
  const managed = process.platform === 'win32'
    ? [join(process.env['ProgramFiles'] || 'C:\\Program Files', 'ClaudeCode')]
    : ['/Library/Application Support/ClaudeCode', '/etc/claude-code'];
  for (const d of managed) assert.equal(siblingOf(join(d, 'CLAUDE.md')), null, d);
});
