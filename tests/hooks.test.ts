import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, existsSync, symlinkSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

// The hooks are tested as Claude Code runs them: the compiled files in hooks/dist/.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const hooks = join(root, 'hooks', 'dist');

type Env = Record<string, string>;
type Fields = Record<string, unknown>;
interface HookOutput {
  hookSpecificOutput?: { permissionDecision?: string; permissionDecisionReason?: string; additionalContext?: string };
}

function hook(name: string, input: string | Fields, env: Env = {}): HookOutput | null {
  const r = spawnSync(process.execPath, [join(hooks, name)], {
    input: typeof input === 'string' ? input : JSON.stringify(input),
    env: { ...process.env, CLAUDE_PLUGIN_OPTION_GATE: 'off', ...env }, // the gate is off unless a test turns it on
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout) as HookOutput : null;
}
const decision = (o: HookOutput | null): string | null => o?.hookSpecificOutput?.permissionDecision ?? null;
const reason = (o: HookOutput | null): string => o?.hookSpecificOutput?.permissionDecisionReason ?? '';
const context = (o: HookOutput | null): string => o?.hookSpecificOutput?.additionalContext ?? '';

function project(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'themis-t-'));
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), c);
  }
  return dir;
}
const text = (dir: string, file: string): string => readFileSync(join(dir, file), 'utf8');
const pre = (dir: string, tool_name: string, tool_input: Fields, env?: Env): HookOutput | null =>
  hook('pre-tool.js', { tool_name, tool_input, cwd: dir }, env);
const write = (dir: string, content: string, file = 'CLAUDE.md', env?: Env): HookOutput | null =>
  pre(dir, 'Write', { file_path: file, content }, env);
const post = (dir: string, tool_name: string, tool_input: Fields, env?: Env): HookOutput | null =>
  hook('post-tool.js', { hook_event_name: 'PostToolUse', tool_name, tool_input, cwd: dir }, env);
const start = (dir: string, env?: Env): HookOutput | null =>
  hook('session-start.js', { hook_event_name: 'SessionStart', source: 'startup', cwd: dir }, env);
const git = (dir: string, ...args: string[]): SpawnSyncReturns<string> => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });

// Approvals are remembered, and directories above the working one read, only in a git repository.
function repoProject(files: Record<string, string> = {}): string {
  const dir = project(files);
  assert.equal(git(dir, 'init', '-q').status, 0);
  return dir;
}

interface HooksJson {
  hooks: Record<string, { hooks: { if?: string }[] }[]>;
}
interface Manifest {
  version: string;
  userConfig: Record<string, unknown>;
}

test('malformed and empty input exit 0 silently', () => {
  for (const h of ['post-tool.js', 'pre-tool.js', 'session-start.js']) {
    const r = spawnSync(process.execPath, [join(hooks, h)], { input: '{not json', encoding: 'utf8' });
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
    assert.equal(hook(h, ''), null);
  }
});

test('BOM-prefixed input is accepted', () => {
  const body = JSON.stringify({ tool_name: 'Write', tool_input: { file_path: 'CLAUDE.md', content: 'x'.repeat(10000) }, cwd: project() });
  assert.equal(decision(hook('pre-tool.js', '\uFEFF' + body)), 'deny');
});

test('cap: write over the cap is denied, under is allowed, other files ignored', () => {
  const dir = project();
  assert.equal(decision(write(dir, 'x'.repeat(10000))), 'deny');
  assert.equal(decision(write(dir, 'x'.repeat(10000), 'AGENTS.md')), 'deny');
  assert.equal(decision(write(dir, 'x'.repeat(10000), '.claude/CLAUDE.local.md')), 'deny');
  assert.equal(write(dir, 'npm test'), null);
  assert.equal(write(dir, 'npm test', 'AGENTS.md'), null);
  assert.equal(write(dir, 'x'.repeat(10000), 'README.md'), null);
});

test('cap: growing past the cap is denied; shrinking an oversized file is allowed', () => {
  for (const name of ['CLAUDE.md', 'AGENTS.md']) {
    const dir = project({ [name]: 'a'.repeat(8900) + '\nOLD' });
    const edit = (d: string, ti: Fields): HookOutput | null => pre(d, 'Edit', { file_path: join(d, name), ...ti });
    assert.equal(decision(edit(dir, { old_string: 'OLD', new_string: 'b'.repeat(300) })), 'deny', name);
    assert.equal(edit(dir, { old_string: 'OLD', new_string: 'b'.repeat(20) }), null, name);
    const over = project({ [name]: 'a'.repeat(12000) });
    assert.equal(edit(over, { old_string: 'a'.repeat(1000), new_string: '' }), null, name);
    const multi = pre(dir, 'MultiEdit', { file_path: name, edits: [{ old_string: 'OLD', new_string: 'c'.repeat(400) }] });
    assert.equal(decision(multi), 'deny', name);
  }
});

test('cap: imports count, code spans do not', () => {
  const dir = project({ 'docs/big.md': 'y'.repeat(8800) });
  const out = write(dir, 'See @docs/big.md\n' + 'z'.repeat(200));
  assert.equal(decision(out), 'deny');
  assert.match(reason(out), /imported/);
  assert.match(reason(out), /themis:themis/);
  assert.equal(write(dir, 'Mention `@docs/big.md` in code only'), null);
});

test('cap: configurable and disableable', () => {
  const dir = project();
  assert.equal(write(dir, 'x'.repeat(10000), 'CLAUDE.md', { CLAUDE_PLUGIN_OPTION_CLAUDE_MD_CAP: '0' }), null);
  assert.equal(decision(write(dir, 'x'.repeat(500), 'AGENTS.md', { CLAUDE_PLUGIN_OPTION_CLAUDE_MD_CAP: '100' })), 'deny');
});

test('shell writes to a rule file are denied; other shell commands pass', () => {
  const dir = project();
  const bash = (command: string, tool_name = 'Bash'): HookOutput | null => pre(dir, tool_name, { command });
  for (const f of ['CLAUDE.md', 'AGENTS.md', 'CLAUDE.local.md']) {
    for (const c of [`echo rule >> ${f}`, `sed -i 's/a/b/' ${f}`, `cat x | tee ${f}`]) assert.equal(decision(bash(c)), 'deny', c);
    assert.equal(decision(bash(`Add-Content ${f} 'x'`, 'PowerShell')), 'deny', f);
    for (const c of [`cat ${f}`, `wc -c ${f}`, `git diff ${f}`]) assert.equal(bash(c), null, c);
  }
  assert.equal(bash('echo AGENTS > notes.txt'), null);
});

test('shell block looks at what the command writes to, not at any ">" in it', () => {
  const dir = project();
  const bash = (command: string, tool_name = 'Bash'): HookOutput | null => pre(dir, tool_name, { command });
  for (const f of ['CLAUDE.md', 'AGENTS.md']) {
    for (const c of [
      `cat ${f} 2>&1`, 'cmp CLAUDE.md AGENTS.md > /dev/null 2>&1', `git diff ${f} > out.patch`, `wc -c ${f} >> sizes.txt`,
      `node -e "console.log([1].map(x => x))" ${f}`, `git commit -m "${f} -> shorter"`, `cat ${f} | tee copy.txt`,
      `grep -c x ${f} 2>/dev/null`, `sed -n 1,5p ${f}`,
    ]) assert.equal(bash(c), null, c);
    for (const c of [`Get-Content ${f} | Out-File copy.txt`, `Get-Content ${f} 2>$null`, `Set-Content notes.txt (Get-Content ${f})`]) assert.equal(bash(c, 'PowerShell'), null, c);
    for (const c of [
      `echo x > ${f}`, `echo x >${f}`, `echo x >> "./docs/${f}"`, `cat > sub/${f} <<EOF`, `printf x 2>&1 >> ${f}`,
      `cat x | tee -a ${f}`, `sed -i 's|a|b|' ${f}`, `perl -i -pe 's/a/b/' ${f}`,
    ]) assert.equal(decision(bash(c)), 'deny', c);
    for (const c of [`'x' | Out-File ${f}`, `Set-Content -Path ${f} -Value x`, `Add-Content .\\${f} 'x'`, `'x' > ${f}`]) assert.equal(decision(bash(c, 'PowerShell')), 'deny', c);
  }
});

const BOTH = /both hold rules/;
const OFF_PAIR = { CLAUDE_PLUGIN_OPTION_MAIN_FILE: 'off' };
const MAIN_CLAUDE = { CLAUDE_PLUGIN_OPTION_MAIN_FILE: 'CLAUDE.md' };

test('pair: an edit to one file never creates or changes the other', () => {
  const dir = project({ 'CLAUDE.md': 'a\n', 'pkg/CLAUDE.md': 'p\n', 'pkg/AGENTS.md': 'p\n' });
  for (const f of ['CLAUDE.md', 'pkg/CLAUDE.md']) assert.equal(post(dir, 'Write', { file_path: f, content: 'changed\n' }), null);
  assert.ok(!existsSync(join(dir, 'AGENTS.md')));
  assert.equal(text(dir, 'pkg/AGENTS.md'), 'p\n');
});

test('pair: two files with rules never stop an edit; Claude is told they both hold rules', () => {
  for (const agents of ['mine\n', 'theirs\n']) {
    const dir = project({ 'CLAUDE.md': 'mine\n', 'AGENTS.md': agents });
    for (const f of ['CLAUDE.md', 'AGENTS.md']) {
      for (const out of [pre(dir, 'Edit', { file_path: f, old_string: 'mine', new_string: 'more' }), write(dir, 'merged\n', f)]) {
        assert.equal(decision(out), null, f);
        assert.match(context(out), BOTH, f);
        assert.match(context(out), /themis:themis/);
      }
    }
  }
  // the same when the edit is what gives the second file rules of its own
  assert.match(context(write(project({ 'CLAUDE.md': 'rules\n' }), 'other rules\n', 'AGENTS.md')), BOTH);
});

test('pair: turning one file into the reference says nothing', () => {
  const dir = project({ 'CLAUDE.md': 'rules\n', 'AGENTS.md': 'rules\n' });
  assert.equal(write(dir, '@AGENTS.md\n'), null);
  assert.equal(write(dir, '@CLAUDE.md\n', 'AGENTS.md'), null);
  assert.equal(write(project({ 'AGENTS.md': 'rules\n' }), '@AGENTS.md\n'), null);
});

test('pair: a rule added to the file that only references is pointed to the one with the text', () => {
  const dir = project({ 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': 'rules\n' });
  const out = write(dir, '@AGENTS.md\n\n- Dates are UTC.\n');
  assert.equal(decision(out), null);
  assert.match(context(out), /rules are in AGENTS\.md, which CLAUDE\.md references/);
  assert.equal(write(dir, 'rules\n- Dates are UTC.\n', 'AGENTS.md'), null);
  // the other way round
  const other = project({ 'CLAUDE.md': 'rules\n', 'AGENTS.md': '@CLAUDE.md\n' });
  assert.match(context(write(other, '@CLAUDE.md\n\n- Dates are UTC.\n', 'AGENTS.md')), /rules are in CLAUDE\.md, which AGENTS\.md references/);
});

test('pair: an edit that drops the reference is pointed out', () => {
  const dir = project({ 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': 'rules\n' });
  assert.match(context(pre(dir, 'Edit', { file_path: 'CLAUDE.md', old_string: '@AGENTS.md', new_string: 'See AGENTS.md' })), /removes the reference/);
});

test('pair: an edit that leaves no file with rules is pointed out', () => {
  const linked = project({ 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': 'rules\n' });
  assert.match(context(write(linked, '@CLAUDE.md\n', 'AGENTS.md')), /only reference each other/);
  assert.match(context(write(project({ 'CLAUDE.md': 'rules\n' }), '@AGENTS.md\n')), /references AGENTS\.md, which does not exist/);
});

test('pair: moving the text to the other file is not taken for a lost reference', () => {
  // the order the skill asks for: the main file first, the reference second
  const toAgents = project({ 'CLAUDE.md': '- Dates are UTC.\n', 'AGENTS.md': '@CLAUDE.md\n' });
  const toClaude = project({ 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': '- Dates are UTC.\n' });
  for (const [dir, file, env] of [[toAgents, 'AGENTS.md', undefined], [toClaude, 'CLAUDE.md', MAIN_CLAUDE]] as const) {
    for (const text of ['- Dates are UTC.\n', '- Dates are UTC.\n- Amounts are cents.\n']) {
      const ctx = context(write(dir, text, file, env));
      assert.match(ctx, BOTH, file);
      assert.doesNotMatch(ctx, /removes the reference/);
    }
  }
  // the main file may get a shorter text than the one it takes over
  assert.match(context(write(toAgents, '- All dates: UTC.\n', 'AGENTS.md')), BOTH);
});

test('cap: a rule file over the cap can still be moved, and only moved', () => {
  const big = '- Dates are stored as UTC.\n'.repeat(500);
  const copies = project({ 'CLAUDE.md': big, 'AGENTS.md': big });
  assert.equal(write(copies, '@AGENTS.md\n'), null);
  assert.equal(write(copies, '@CLAUDE.md\n\nRead `CLAUDE.md` before any work: it holds the project rules.\n', 'AGENTS.md', MAIN_CLAUDE), null);
  const single = project({ 'CLAUDE.md': big.replace(/\n/g, '\r\n') });
  assert.notEqual(decision(write(single, big, 'AGENTS.md')), 'deny');
  assert.equal(decision(write(single, `${big}- One more.\n`, 'AGENTS.md')), 'deny');
  assert.equal(decision(write(project({ 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': big }), '@AGENTS.md\n- One more.\n')), 'deny');
  assert.equal(decision(write(project({ 'docs/big.md': big }), '@docs/big.md\n')), 'deny'); // another import is not a move
});

test('gate: a rule the pair already has is not new in the other file', () => {
  const dir = project({ 'CLAUDE.md': '- Write clean code.\n' });
  const env = { CLAUDE_PLUGIN_OPTION_GATE: 'ask' };
  assert.notEqual(decision(write(dir, '- Write clean code.\n', 'AGENTS.md', env)), 'ask');
  assert.equal(decision(write(dir, '- Write clean code.\n- Follow best practices.\n', 'AGENTS.md', env)), 'ask');
});

test('pair: the cap decides before the pair speaks', () => {
  const out = write(project({ 'CLAUDE.md': 'mine\n', 'AGENTS.md': 'theirs\n' }), 'x'.repeat(10000));
  assert.equal(decision(out), 'deny');
  assert.match(reason(out), /cap/);
});

test('pair: the note about the pair goes with what the gate says', () => {
  const dir = project({ 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': 'rules\n' });
  const added = '@AGENTS.md\n\n- Write clean code.\n';
  const report = write(dir, added, 'CLAUDE.md', { CLAUDE_PLUGIN_OPTION_GATE: 'report' });
  assert.match(context(report), /generic-advice/);
  assert.match(context(report), /which CLAUDE\.md references/);
  const ask = write(dir, added, 'CLAUDE.md', { CLAUDE_PLUGIN_OPTION_GATE: 'ask' });
  assert.equal(decision(ask), 'ask');
  assert.match(context(ask), /which CLAUDE\.md references/);
});

test('start: silent for a reference, a single file or none', () => {
  assert.equal(start(project()), null);
  assert.equal(start(project({ 'CLAUDE.md': 'a\n' })), null);
  assert.equal(start(project({ '.claude/AGENTS.md': 'a\n' })), null);
  assert.equal(start(project({ 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': 'a\n', 'CLAUDE.local.md': 'me\n' })), null);
});

test('start: two files with rules are reported, and a difference is for the user to settle', () => {
  const same = context(start(project({ 'CLAUDE.md': 'a\n', 'AGENTS.md': 'a\n' })));
  assert.match(same, /same rules twice: CLAUDE\.md and AGENTS\.md/);
  assert.match(same, /\/themis:themis sync/);
  const ctx = context(start(project({ 'CLAUDE.md': 'a\n', 'AGENTS.md': 'b\n' })));
  assert.match(ctx, /different rules: CLAUDE\.md \(modified .* UTC\) and AGENTS\.md \(modified .* UTC\)/);
  assert.match(ctx, /ask the user which/);
});

test('start: a reference to nothing is reported', () => {
  assert.match(context(start(project({ 'CLAUDE.md': '@AGENTS.md\n' }))), /broken: CLAUDE\.md references AGENTS\.md, which does not exist/);
  assert.match(context(start(project({ 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': '@CLAUDE.md\n' }))), /broken: CLAUDE\.md and AGENTS\.md only reference each other/);
});

test('start: AGENTS.md that references CLAUDE.md is reported unless the user chose it', () => {
  const dir = project({ 'CLAUDE.md': 'a\n', 'AGENTS.md': '@CLAUDE.md\n' });
  assert.match(context(start(dir)), /AGENTS\.md references CLAUDE\.md, .*Codex/);
  assert.equal(start(dir, MAIN_CLAUDE), null);
});

test('start: below the directory of a reference, Claude is told to read the file it does not get', () => {
  const dir = repoProject({ 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': 'a\n', 'src/deep/x.js': '', 'pkg/CLAUDE.md': '@AGENTS.md\n', 'pkg/AGENTS.md': 'p\n' });
  const path = `${dir.replace(/\\/g, '/')}/AGENTS.md`;
  for (const cwd of ['src', 'src/deep', 'pkg']) {
    const ctx = context(start(join(dir, cwd)));
    assert.ok(ctx.replace(/\\/g, '/').toLowerCase().includes(path.toLowerCase()), `${cwd}: ${ctx}`);
    assert.match(ctx, /Read it/);
    assert.doesNotMatch(ctx, /pkg\/AGENTS\.md/); // that one is in the working directory, so Claude Code expands it
  }
  assert.equal(start(dir), null);
  assert.equal(start(join(repoProject({ 'CLAUDE.md': 'a\n', 'AGENTS.md': '@CLAUDE.md\n', 'src/x.js': '' }), 'src'), MAIN_CLAUDE), null);
  const dot = repoProject({ '.claude/CLAUDE.md': '@../AGENTS.md\n', 'AGENTS.md': 'a\n', 'src/x.js': '' });
  assert.match(context(start(join(dot, 'src'))), /AGENTS\.md/);
});

test('start: the file above is found outside git, above the repository and in .claude/', () => {
  const has = (from: string, path: string): void => {
    assert.ok(context(start(from)).replace(/\\/g, '/').toLowerCase().includes(`/${path}`.toLowerCase()), `${from}: ${path}`);
  };
  const plain = project({ 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': 'a\n', 'src/x.js': '' });
  has(join(plain, 'src'), 'AGENTS.md');
  const inner = project({ 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': 'a\n', 'repo/src/x.js': '' });
  git(join(inner, 'repo'), 'init', '-q');
  has(join(inner, 'repo'), 'AGENTS.md');
  has(join(inner, 'repo', 'src'), 'AGENTS.md');
  has(join(repoProject({ '.claude/CLAUDE.md': '@AGENTS.md\n', '.claude/AGENTS.md': 'a\n', 'src/x.js': '' }), 'src'), '.claude/AGENTS.md');
  // what is above is only read for this: two texts there are not this project's to report
  assert.equal(start(join(project({ 'CLAUDE.md': 'a\n', 'AGENTS.md': 'b\n', 'src/x.js': '' }), 'src')), null);
});

test('start: an empty file beside the rules is reported', () => {
  assert.match(context(start(project({ 'CLAUDE.md': '', 'AGENTS.md': 'a\n' }))), /broken: CLAUDE\.md is empty/);
});

test('start: a link to some other file is not a pair', (t) => {
  const dir = project({ 'shared/rules.md': 'other\n', 'AGENTS.md': 'rules\n' });
  try { symlinkSync(join(dir, 'shared', 'rules.md'), join(dir, 'CLAUDE.md')); } catch { t.skip('symlinks are not available here'); return; }
  assert.match(context(start(dir)), /different rules/);
});

test('start: a symlinked pair says nothing', (t) => {
  const dir = project({ 'AGENTS.md': 'rules\n' });
  try { symlinkSync(join(dir, 'AGENTS.md'), join(dir, 'CLAUDE.md')); } catch { t.skip('symlinks are not available here'); return; }
  assert.equal(pre(dir, 'Edit', { file_path: 'AGENTS.md', old_string: 'rules', new_string: 'r' }), null);
  assert.equal(start(dir), null);
});

test('start: ~/.claude has no pair', () => {
  const home = project({ '.claude/CLAUDE.md': 'global\n', '.claude/AGENTS.md': 'other\n' });
  assert.equal(start(join(home, '.claude'), { HOME: home, USERPROFILE: home }), null);
});

test('start: a project directory called ClaudeCode is checked like any other', () => {
  const dir = project({ 'ClaudeCode/CLAUDE.md': 'a\n', 'ClaudeCode/AGENTS.md': 'b\n' });
  assert.match(context(start(join(dir, 'ClaudeCode'))), /different rules/);
});

test('start: outside a git repo only the working directory is checked', () => {
  // a session opened in a home directory must not report on the projects under it
  const home = project({ 'projects/one/CLAUDE.md': 'a\n', 'projects/one/AGENTS.md': 'b\n', 'deep/er/AGENTS.md': 'x\n', 'deep/er/CLAUDE.md': 'y\n' });
  assert.equal(start(home), null);
  assert.match(context(start(join(home, 'projects', 'one'))), /different rules: CLAUDE\.md/);
});

test('start: in a git repo the directories above and below are checked and ignored ones skipped', () => {
  const dir = repoProject({
    'CLAUDE.md': 'a\n', 'AGENTS.md': 'b\n', '.gitignore': 'dist/\nnode_modules/\n',
    'app/src/x.js': '', 'app/src/pkg/CLAUDE.md': 'p\n', 'app/src/pkg/AGENTS.md': 'q\n',
    'other/CLAUDE.md': 'o\n', 'other/AGENTS.md': 'u\n',
    'dist/AGENTS.md': 'built\n', 'dist/CLAUDE.md': 'other\n',
    'node_modules/dep/AGENTS.md': 'vendored\n', 'node_modules/dep/CLAUDE.md': 'v2\n',
  });
  const ctx = context(start(join(dir, 'app', 'src')));
  assert.match(ctx, /different rules: \S*[\\/]themis-t-\w+\/CLAUDE\.md/);
  assert.match(ctx, /different rules: pkg\/CLAUDE\.md/);
  assert.doesNotMatch(ctx, /other\//);
  assert.doesNotMatch(ctx, /dist|node_modules/);
});

test('main_file=off: no notice and no note, and the cap still applies', () => {
  const dir = project({ 'CLAUDE.md': 'mine\n', 'AGENTS.md': 'theirs\n' });
  assert.equal(start(dir, OFF_PAIR), null);
  assert.equal(pre(dir, 'Edit', { file_path: 'CLAUDE.md', old_string: 'mine', new_string: 'm' }, OFF_PAIR), null);
  assert.equal(decision(write(dir, 'x'.repeat(10000), 'AGENTS.md', OFF_PAIR)), 'deny');
});

// The gate. "- Write clean code." is generic advice (question 3), which needs no repository facts.
const GENERIC = '- Write clean code.\n';
const GOTCHA = '- Run `make seed` before the first test run: the fixtures database is not created by the test command.\n';
const ASK = { CLAUDE_PLUGIN_OPTION_GATE: 'ask' };
const accepted = (dir: string): string => join(dir, '.claude', 'themis-accepted.json');
const REPORT = { CLAUDE_PLUGIN_OPTION_GATE: 'report' };
const OFF = { CLAUDE_PLUGIN_OPTION_GATE: 'off' };
const sessionId = (): string => `s-${Date.now()}-${Math.random()}`;
const preIn = (dir: string, session_id: string, tool_name: string, tool_input: Fields, env: Env): HookOutput | null =>
  hook('pre-tool.js', { session_id, tool_name, tool_input, cwd: dir }, env);
const postIn = (dir: string, session_id: string, tool_name: string, tool_input: Fields, env: Env): HookOutput | null =>
  hook('post-tool.js', { session_id, hook_event_name: 'PostToolUse', tool_name, tool_input, cwd: dir }, env);

test('gate=ask: a generic rule asks, a valid gotcha passes', () => {
  const dir = project();
  const out = write(dir, GENERIC, 'CLAUDE.md', ASK);
  assert.equal(decision(out), 'ask');
  assert.match(reason(out), /generic-advice/);
  assert.equal(decision(write(project(), GOTCHA, 'CLAUDE.md', ASK)), null); // at most a note for Claude
});

test('gate defaults to report: tells Claude without interrupting', () => {
  const out = write(project(), GENERIC, 'CLAUDE.md', { CLAUDE_PLUGIN_OPTION_GATE: '' }); // empty = the default
  assert.equal(decision(out), null);
  assert.match(context(out), /generic-advice/);
  assert.match(context(out), /themis did not block this edit\. Tell the user which of these rules were flagged and why\./);
  assert.doesNotMatch(context(out), /Approve|Deny|Drop or fix/);
});

test('gate=ask: an unresolved reference does not ask; Claude gets a note naming it', () => {
  const dir = repoProject({ 'package.json': '{"name":"ledger"}', 'docs/guide.md': '' });
  const out = write(dir, '- See `docs/missing.md` for the layers.\n', 'CLAUDE.md', ASK);
  assert.equal(decision(out), null);
  assert.ok(out !== null);
  assert.match(context(out), /unresolved-reference \(`docs\/missing\.md` not found\)/);
  assert.doesNotMatch(context(out), /may not be needed/);
});

// A flagged rule and a kept rule with a note in one edit: the note must reach Claude too.
const MIXED = '- Write clean code.\n- See `docs/missing.md` for the layers.\n';
const LEDGER_DOCS = { 'package.json': '{"name":"ledger"}', 'docs/guide.md': '' };
test('gate=report: the notes of kept rules go with the flags of an edit', () => {
  const out = write(repoProject(LEDGER_DOCS), MIXED, 'CLAUDE.md', REPORT);
  assert.equal(decision(out), null);
  assert.match(context(out), /generic-advice/);
  assert.match(context(out), /themis did not block this edit[^\n]*\n\nthemis: notes on rules kept as written:\n.*unresolved-reference \(`docs\/missing\.md` not found\)/s);
});
test('gate=ask: the notes of kept rules go to Claude beside the ask', () => {
  const out = write(repoProject(LEDGER_DOCS), MIXED, 'CLAUDE.md', ASK);
  assert.equal(decision(out), 'ask');
  assert.match(reason(out), /generic-advice/);
  assert.doesNotMatch(reason(out), /unresolved-reference/);
  assert.match(context(out), /unresolved-reference \(`docs\/missing\.md` not found\)/);
});

test('gate_paths turns on the described-path check; it is off by default', () => {
  const files = { 'package.json': '{"name":"gpu"}', 'lib/nvidia.js': '// Executes nvidia-smi and parses the CSV output.\n' };
  const rule = '- `lib/nvidia.js` — Executes nvidia-smi and parses CSV output\n';
  const off = write(repoProject(files), rule, 'CLAUDE.md', REPORT);
  assert.doesNotMatch(off === null ? '' : context(off), /inferable-path/);
  const on = write(repoProject(files), rule, 'CLAUDE.md', { ...REPORT, CLAUDE_PLUGIN_OPTION_GATE_PATHS: 'true' });
  assert.ok(on !== null);
  assert.match(context(on), /inferable-path/);
});

test('gate=off is silent; ask falls back to report when no prompt can be answered', () => {
  assert.equal(write(project(), GENERIC, 'CLAUDE.md', { CLAUDE_PLUGIN_OPTION_GATE: 'off' }), null);
  for (const extra of [{ permission_mode: 'dontAsk' }, { permission_mode: 'bypassPermissions' }, { agent_id: 'agent-1' }]) {
    const out = hook('pre-tool.js', { tool_name: 'Write', tool_input: { file_path: 'CLAUDE.md', content: GENERIC }, cwd: project(), ...extra }, ASK);
    assert.equal(decision(out), null);
    assert.match(context(out), /generic-advice/);
  }
});

test('gate: an Edit is judged on the rules it adds, not the ones already there', () => {
  const dir = project({ 'CLAUDE.md': `${GENERIC}${GOTCHA}` });
  const out = pre(dir, 'Edit', { file_path: 'CLAUDE.md', old_string: GOTCHA, new_string: `${GOTCHA}- Keep functions small.\n` }, ASK);
  assert.equal(decision(out), 'ask');
  assert.match(reason(out), /1 of 1/);
  assert.doesNotMatch(reason(out), /Write clean code/);
  assert.equal(pre(dir, 'Edit', { file_path: 'CLAUDE.md', old_string: GOTCHA, new_string: '' }, ASK), null); // removing adds nothing
});

test('gate: the cap decides before the gate speaks', () => {
  const out = write(project(), `${GENERIC}${'x'.repeat(10000)}`, 'CLAUDE.md', ASK);
  assert.equal(decision(out), 'deny');
  assert.doesNotMatch(reason(out), /themis: \d+ of/);
});

test('gate: an approved ask is remembered by the PostToolUse that follows', () => {
  const dir = repoProject();
  const session_id = `s-${Date.now()}-${Math.random()}`;
  const input = { file_path: 'CLAUDE.md', content: GENERIC };
  assert.equal(decision(hook('pre-tool.js', { session_id, tool_name: 'Write', tool_input: input, cwd: dir }, ASK)), 'ask');
  writeFileSync(join(dir, 'CLAUDE.md'), GENERIC); // what the approved Write does
  hook('post-tool.js', { session_id, hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: input, cwd: dir }, ASK);
  assert.match(readFileSync(accepted(dir), 'utf8'), /"code": "generic-advice"/);
  assert.equal(decision(hook('pre-tool.js', { session_id, tool_name: 'Write', tool_input: { file_path: 'CLAUDE.md', content: `${GENERIC}\n` }, cwd: dir }, ASK)), null);
});

test('gate: nothing is recorded without a pending ask, nor in report mode', () => {
  const dir = repoProject();
  writeFileSync(join(dir, 'CLAUDE.md'), GENERIC);
  post(dir, 'Write', { file_path: 'CLAUDE.md', content: GENERIC }, ASK);
  assert.ok(!existsSync(accepted(dir)));
  const session_id = `r-${Date.now()}-${Math.random()}`;
  const input = { file_path: 'CLAUDE.md', content: GENERIC };
  hook('pre-tool.js', { session_id, tool_name: 'Write', tool_input: input, cwd: dir }, { CLAUDE_PLUGIN_OPTION_GATE: 'report' });
  hook('post-tool.js', { session_id, hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: input, cwd: dir }, { CLAUDE_PLUGIN_OPTION_GATE: 'report' });
  assert.ok(!existsSync(accepted(dir)));
});

test('gate: a denied ask leaves nothing to record for the same edit in report mode', () => {
  const dir = repoProject();
  const s = sessionId();
  const input = { file_path: 'CLAUDE.md', content: GENERIC };
  assert.equal(decision(preIn(dir, s, 'Write', input, ASK)), 'ask'); // denied: the file is not written, no PostToolUse
  assert.equal(decision(preIn(dir, s, 'Write', input, REPORT)), null);
  writeFileSync(join(dir, 'CLAUDE.md'), GENERIC);
  postIn(dir, s, 'Write', input, REPORT);
  assert.ok(!existsSync(accepted(dir)));
});

test('gate: an ask followed by the same edit with the gate off records nothing', () => {
  const dir = repoProject();
  const s = sessionId();
  const input = { file_path: 'CLAUDE.md', content: GENERIC };
  assert.equal(decision(preIn(dir, s, 'Write', input, ASK)), 'ask');
  assert.equal(preIn(dir, s, 'Write', input, OFF), null);
  writeFileSync(join(dir, 'CLAUDE.md'), GENERIC);
  postIn(dir, s, 'Write', input, OFF);
  assert.ok(!existsSync(accepted(dir)));
});

test('gate: a MultiEdit is judged on the rules its edits add', () => {
  const dir = repoProject({ 'CLAUDE.md': GOTCHA });
  const out = pre(dir, 'MultiEdit', { file_path: 'CLAUDE.md', edits: [{ old_string: GOTCHA, new_string: `${GOTCHA}${GENERIC}` }] }, ASK);
  assert.equal(decision(out), 'ask');
  assert.match(reason(out), /1 of 1 new rules/);
  assert.match(reason(out), /generic-advice/);
});

test('gate: outside a git repository an approval is not remembered', () => {
  const dir = project();
  const s = sessionId();
  const input = { file_path: 'CLAUDE.md', content: GENERIC };
  assert.equal(decision(preIn(dir, s, 'Write', input, ASK)), 'ask');
  writeFileSync(join(dir, 'CLAUDE.md'), GENERIC);
  postIn(dir, s, 'Write', input, ASK);
  assert.ok(!existsSync(accepted(dir)));
  assert.ok(!existsSync(join(dir, '.claude')));
});

test('manifest, hooks and skill are consistent', () => {
  const manifest = JSON.parse(readFileSync(join(root, '.claude-plugin', 'plugin.json'), 'utf8')) as Manifest;
  assert.equal(manifest.version, '3.0.0');
  assert.deepEqual(Object.keys(manifest.userConfig), ['claude_md_cap', 'main_file', 'gate', 'gate_paths']);
  assert.equal((manifest.userConfig['main_file'] as { default?: string }).default, 'AGENTS.md');
  assert.equal((manifest.userConfig['gate_paths'] as { default?: boolean }).default, false);
  assert.equal((manifest.userConfig['gate'] as { default?: string }).default, 'report');
  const hooksJson = readFileSync(join(root, 'hooks', 'hooks.json'), 'utf8');
  const handlers = (JSON.parse(hooksJson) as HooksJson).hooks;
  const scripts = hooksJson.match(/hooks\/dist\/[\w-]+\.js/g) ?? [];
  assert.ok(scripts.length > 0);
  for (const f of scripts) assert.ok(existsSync(join(root, f)), f);
  // `if` takes one rule, so each shell and each file name needs its own handler
  for (const rule of ['Bash(*CLAUDE*)', 'Bash(*AGENTS*)', 'PowerShell(*CLAUDE*)', 'PowerShell(*AGENTS*)'])
    assert.ok(handlers['PreToolUse']?.some((m) => m.hooks.some((h) => h.if === rule)), rule);
  assert.deepEqual(readdirSync(join(root, 'skills')), ['themis']);
  assert.ok(!existsSync(join(root, 'agents')));
  const md = readFileSync(join(root, 'skills', 'themis', 'SKILL.md'), 'utf8').replace(/\r/g, '');
  assert.match(md, /^---\nname: themis\ndescription: "[^"]+"\nwhen_to_use: "[^"]+"/);
  assert.match(md, /AGENTS\.md/);
});

test('the skill tells every mode to run the gate', () => {
  const md = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'skills', 'themis', 'SKILL.md'), 'utf8').replace(/\r/g, '');
  assert.match(md, /gate\.js check/);
  assert.match(md, /gate\.js audit/);
  assert.ok(!md.includes('## What does not belong'));
  assert.ok(md.length <= 7000, `${md.length} characters`);
});
