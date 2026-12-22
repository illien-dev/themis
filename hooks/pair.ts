// CLAUDE.md and AGENTS.md in one directory: one holds the rules, the other references it with @path.
// Nothing here writes a file. The skill's sync mode turns two texts into a text and a reference.
import { existsSync, lstatSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { homedir } from 'node:os';
import { newRules, onlyImports } from './gate/extract.ts';
import { gitLines, imports, option, read } from './lib.ts';

export type MainFile = 'CLAUDE.md' | 'AGENTS.md';
// none | one file | one references the other | the same text twice | two texts | a reference that leads to no rules
export type PairState = 'none' | 'single' | 'linked' | 'copies' | 'differ' | 'broken';
export interface Pair { readonly state: PairState; readonly main: MainFile | null } // main: the file with the text, when linked by @path

// Tools that take `@CLAUDE.md` in AGENTS.md for plain text; the list and its sources are in docs/hooks.md.
const NO_EXPANSION = 'Codex, Kimi, opencode, Zed, Cline and Roo Code';

const same = (a: string, b: string): boolean => resolve(a).toLowerCase() === resolve(b).toLowerCase();
const slashes = (p: string): string => p.replace(/\\/g, '/');

// The main_file option: which of the two holds the text. AGENTS.md by default, because every tool reads
// it as it is, while a reference in it reaches only the tools that expand @path.
export function mainFile(): MainFile | 'off' {
  const v = option('main_file', 'AGENTS.md').trim().toLowerCase();
  if (/^(?:off|false|none|no)$/.test(v)) return 'off';
  return v === 'claude.md' ? 'CLAUDE.md' : 'AGENTS.md';
}

// The user's ~/.claude and the managed-policy directories are Claude Code's own: no AGENTS.md there.
const OWN_DIRS = [join(homedir(), '.claude'), '/Library/Application Support/ClaudeCode', '/etc/claude-code',
  join(process.env['ProgramFiles'] || 'C:\\Program Files', 'ClaudeCode')];
const paired = (dir: string): boolean => mainFile() !== 'off' && !OWN_DIRS.some((d) => same(dir, d));

const SIBLING: Readonly<Record<string, MainFile>> = { 'claude.md': 'AGENTS.md', 'agents.md': 'CLAUDE.md' };

// The other file of the pair, or null: CLAUDE.local.md and any other file have none.
export function siblingOf(file: string): string | null {
  const name = SIBLING[basename(file).toLowerCase()];
  return name !== undefined && paired(dirname(file)) ? join(dirname(file), name) : null;
}

// Is there anything in the text besides lines of @path?
const hasOwnText = (text: string): boolean => text.split(/\r?\n/).some((l) => l.trim() !== '' && !onlyImports(l));

export function pairOf(dir: string, claude: string | null, agents: string | null): Pair {
  const [c, a] = [join(dir, 'CLAUDE.md'), join(dir, 'AGENTS.md')];
  const at = (state: PairState, main: MainFile | null = null): Pair => ({ state, main });
  const claudeRefers = claude !== null && imports(c, claude).some((p) => same(p, a));
  const agentsRefers = agents !== null && imports(a, agents).some((p) => same(p, c));
  if (claude === null || agents === null) {
    if (claude === null && agents === null) return at('none');
    return at(claudeRefers || agentsRefers ? 'broken' : 'single');
  }
  if (claudeRefers && agentsRefers) {
    if (hasOwnText(agents)) return at('linked', 'AGENTS.md');
    return hasOwnText(claude) ? at('linked', 'CLAUDE.md') : at('broken');
  }
  if (claudeRefers) return at('linked', 'AGENTS.md');
  if (agentsRefers) return at('linked', 'CLAUDE.md');
  return at(claude === agents ? 'copies' : 'differ');
}

// The same from the disk. One file behind both names (a symlink) is linked, with no main to point to.
export function pairIn(dir: string): Pair {
  const [c, a] = [join(dir, 'CLAUDE.md'), join(dir, 'AGENTS.md')];
  if (existsSync(c) && existsSync(a)
    && (lstatSync(c).isSymbolicLink() || lstatSync(a).isSymbolicLink() || same(realpathSync(c), realpathSync(a)))) return { state: 'linked', main: null };
  return pairOf(dir, read(c), read(a));
}

// The directories from cwd up to the root of its repository, and only cwd outside one.
function upward(cwd: string): string[] {
  const dirs = [cwd];
  const top = gitLines(cwd, ['rev-parse', '--show-toplevel'])?.[0];
  if (top === undefined) return dirs;
  for (let d = cwd; !same(d, top) && d !== dirname(d);) { d = dirname(d); dirs.push(d); }
  return dirs;
}

// Directories that may hold a pair: the ones Claude Code loads at launch (the working directory up to the
// repository root, and their .claude/) and the ones below that it loads on demand. Outside a repository
// only the working directory: a session opened in a home directory must not report every project under it.
function ruleDirs(cwd: string, above: readonly string[]): string[] {
  const dirs = new Set<string>();
  const add = (d: string): void => { dirs.add(d); dirs.add(join(d, '.claude')); };
  above.forEach(add);
  for (const f of gitLines(cwd, ['ls-files', '-z', '-co', '--exclude-standard', '--', '*CLAUDE.md', '*AGENTS.md']) ?? []) add(dirname(resolve(cwd, f)));
  return [...dirs].sort();
}

// One line per pair that is not a text and a reference to it; paths are relative to cwd when below it.
function problems(cwd: string, above: readonly string[]): string[] {
  const rel = (p: string): string => slashes(relative(cwd, p).startsWith('..') ? p : relative(cwd, p));
  const dated = (p: string): string => `${rel(p)} (modified ${statSync(p).mtime.toISOString().slice(0, 16).replace('T', ' ')} UTC)`;
  const out: string[] = [];
  for (const dir of ruleDirs(cwd, above)) {
    if (!paired(dir)) continue;
    const [c, a] = [join(dir, 'CLAUDE.md'), join(dir, 'AGENTS.md')];
    const { state, main } = pairIn(dir);
    if (state === 'copies') out.push(`the same rules twice: ${rel(c)} and ${rel(a)}`);
    else if (state === 'differ') out.push(`different rules: ${dated(c)} and ${dated(a)}`);
    else if (state === 'broken') {
      out.push(existsSync(c) && existsSync(a)
        ? `broken: ${rel(c)} and ${rel(a)} only reference each other, so neither holds rules`
        : existsSync(c) ? `broken: ${rel(c)} references ${rel(a)}, which does not exist` : `broken: ${rel(a)} references ${rel(c)}, which does not exist`);
    } else if (main === 'CLAUDE.md' && mainFile() === 'AGENTS.md') {
      out.push(`${rel(a)} only references ${rel(c)}: tools that do not expand @path (${NO_EXPANSION}) get no rules from it`);
    }
  }
  return out;
}

// The AGENTS.md files above cwd that a CLAUDE.md of theirs references. Claude Code loads that CLAUDE.md but
// treats a file outside the working directory as external and leaves the reference unexpanded until the
// user approves it (seen in 2.1.356, where a headless session gets no rules and no warning).
function unexpanded(above: readonly string[]): string[] {
  const out: string[] = [];
  for (const dir of above.slice(1)) {
    const agents = join(dir, 'AGENTS.md');
    if (!paired(dir) || !existsSync(agents) || pairIn(dir).main === 'CLAUDE.md') continue;
    const refers = (f: string): boolean => { const t = read(f); return t !== null && imports(f, t).some((p) => same(p, agents)); };
    if (refers(join(dir, 'CLAUDE.md')) || refers(join(dir, '.claude', 'CLAUDE.md'))) out.push(slashes(agents));
  }
  return out;
}

// What Claude is told when a session starts; '' when there is nothing to say.
export function startNotice(from: string): string {
  if (mainFile() === 'off') return '';
  const cwd = resolve(from); // one spelling per directory, whatever separators the payload used
  const above = upward(cwd);
  const parts: string[] = [];
  const missing = unexpanded(above);
  if (missing.length > 0) {
    parts.push(`themis: this session started below the directory of ${missing.join(' and ')}. Claude Code does not expand the @AGENTS.md ` +
      'of a directory above the working one until the user approves it. If the rules of that file are not in your context, Read it before ' +
      'your first answer and follow them as project instructions.');
  }
  const found = problems(cwd, above);
  if (found.length > 0) {
    parts.push(`themis: one of CLAUDE.md and AGENTS.md should hold the rules and the other only reference it. Not so here:\n${found.map((p) => `- ${p}`).join('\n')}\n` +
      'themis does not copy one file to the other. Tell the user which files these are and offer `/themis:themis sync`, which leaves one text ' +
      'and a reference. Where the rules differ, do not pick a version: ask the user which text is right.');
  }
  return parts.join('\n\n');
}

// What Claude is told about an edit that leaves the pair worse than a text and a reference; '' otherwise.
export function editNote(file: string, before: string | null, after: string): string {
  const sibling = siblingOf(file);
  if (sibling === null) return '';
  const dir = dirname(file);
  const [name, other] = [basename(file), basename(sibling) as MainFile];
  const now = pairIn(dir);
  if (now.state === 'linked' && now.main === null) return '';
  const theirs = read(sibling);
  const next = other === 'AGENTS.md' ? pairOf(dir, after, theirs) : pairOf(dir, theirs, after);
  if (now.main === other) { // this file is the reference
    if (next.main !== other) {
      return `themis: this edit removes the reference to ${other} from ${name}, and the tools that read ${name} would lose the rules of ${other}. Keep the line @${other}.`;
    }
    if (newRules(before, after).some((r) => !onlyImports(r.text))) {
      return `themis: ${name} only references ${other}. Write a rule meant for every tool in ${other}; keep in ${name} only what is for the tools that read ${name} alone.`;
    }
    return '';
  }
  if (next.state !== 'copies' && next.state !== 'differ') return '';
  return `themis: after this edit ${name} and ${other} both hold rules, and themis does not copy one to the other. ` +
    'If your next step is not to replace one of them with its reference, load the themis:themis skill and follow its sync section.';
}
