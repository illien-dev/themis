// CLAUDE.md and AGENTS.md in one directory: one holds the rules, the other references it with @path.
// Nothing here writes a file. The skill's sync mode turns two texts into a text and a reference.
import { existsSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { homedir } from 'node:os';
import { newRules, onlyImports } from './gate/extract.ts';
import { gitLines, imports, option, read } from './lib.ts';

export type MainFile = 'CLAUDE.md' | 'AGENTS.md';
// none | one file | one references the other | the same text twice | two texts | a file whose readers get no rules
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

// "Read `CLAUDE.md` before any work": a line that sends the reader to the other file and states nothing itself.
const pointsTo = (line: string, other: MainFile): boolean => line.includes(other) && /^\s*(?:[-*]\s+)?(?:read|see|follow|lee|consulta|sigue)\s/i.test(line);

// Is there anything in the text besides references to the other file, headings and blank lines?
const hasOwnText = (text: string, other: MainFile): boolean =>
  text.split(/\r?\n/).some((l) => l.trim() !== '' && !/^\s*#{1,6}\s/.test(l) && !onlyImports(l) && !pointsTo(l, other));

// Line endings and the end of the file change with the editor and the checkout; the rules do not.
const sameText = (a: string, b: string): boolean => a.replace(/\r\n/g, '\n').trimEnd() === b.replace(/\r\n/g, '\n').trimEnd();

export function pairOf(dir: string, claude: string | null, agents: string | null): Pair {
  const [c, a] = [join(dir, 'CLAUDE.md'), join(dir, 'AGENTS.md')];
  const at = (state: PairState, main: MainFile | null = null): Pair => ({ state, main });
  const [noClaude, noAgents] = [claude === null || claude.trim() === '', agents === null || agents.trim() === ''];
  if (noClaude && noAgents) return at('none');
  const claudeRefers = claude !== null && imports(c, claude).some((p) => same(p, a));
  const agentsRefers = agents !== null && imports(a, agents).some((p) => same(p, c));
  if (claude === null || agents === null) return at(claudeRefers || agentsRefers ? 'broken' : 'single');
  if (noClaude || noAgents) return at('broken');
  if (claudeRefers && agentsRefers) {
    if (hasOwnText(agents, 'CLAUDE.md')) return at('linked', 'AGENTS.md');
    return hasOwnText(claude, 'AGENTS.md') ? at('linked', 'CLAUDE.md') : at('broken');
  }
  if (claudeRefers) return at('linked', 'AGENTS.md');
  if (agentsRefers) return at('linked', 'CLAUDE.md');
  return at(sameText(claude, agents) ? 'copies' : 'differ');
}

// Why the readers of one of the two files get no rules, for a broken pair.
function brokenText(claude: string | null, agents: string | null, c: string, a: string): string {
  if (claude === null) return `${a} references ${c}, which does not exist`;
  if (agents === null) return `${c} references ${a}, which does not exist`;
  if (claude.trim() === '') return `${c} is empty and does not reference ${a}`;
  if (agents.trim() === '') return `${a} is empty`;
  return `${c} and ${a} only reference each other, so neither holds rules`;
}

// The same from the disk. One file behind both names (a link from one to the other) is linked, with no main to point to.
export function pairIn(dir: string): Pair {
  const [c, a] = [join(dir, 'CLAUDE.md'), join(dir, 'AGENTS.md')];
  if (existsSync(c) && existsSync(a) && same(realpathSync(c), realpathSync(a))) return { state: 'linked', main: null };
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
    else if (state === 'broken') out.push(`broken: ${brokenText(read(c), read(a), rel(c), rel(a))}`);
    else if (main === 'CLAUDE.md' && mainFile() === 'AGENTS.md') {
      out.push(`${rel(a)} references ${rel(c)}, and tools that do not expand @path (${NO_EXPANSION}) do not get the rules that are there`);
    }
  }
  return out;
}

// The AGENTS.md files above cwd that a CLAUDE.md of theirs references. Claude Code loads that CLAUDE.md, from
// any directory above and not only up to the repository root, but treats a file outside the working directory
// as external and leaves the reference unexpanded until the user approves it (seen in 2.1.356, where a
// headless session gets no rules and no warning).
function unexpanded(cwd: string): string[] {
  const out = new Set<string>();
  for (let dir = dirname(cwd), last = cwd; dir !== last; last = dir, dir = dirname(dir)) {
    for (const from of [dir, join(dir, '.claude')]) {
      const claude = join(from, 'CLAUDE.md');
      const text = paired(from) ? read(claude) : null;
      if (text === null) continue;
      for (const agents of [join(dir, 'AGENTS.md'), join(dir, '.claude', 'AGENTS.md')]) {
        if (existsSync(agents) && imports(claude, text).some((p) => same(p, agents)) && pairIn(dirname(agents)).main !== 'CLAUDE.md') out.add(slashes(agents));
      }
    }
  }
  return [...out];
}

// What Claude is told when a session starts; '' when there is nothing to say.
export function startNotice(from: string): string {
  if (mainFile() === 'off') return '';
  const cwd = resolve(from); // one spelling per directory, whatever separators the payload used
  const above = upward(cwd);
  const parts: string[] = [];
  const missing = unexpanded(cwd);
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
  const [name, other] = [basename(sibling) === 'AGENTS.md' ? 'CLAUDE.md' : 'AGENTS.md', basename(sibling) as MainFile];
  const now = pairIn(dir);
  if (now.state === 'linked' && now.main === null) return '';
  const theirs = read(sibling);
  const [claude, agents] = name === 'CLAUDE.md' ? [after, theirs] : [theirs, after];
  const next = pairOf(dir, claude, agents);
  if (next.state === 'broken') {
    return `themis: after this edit ${brokenText(claude, agents, 'CLAUDE.md', 'AGENTS.md')}. Write the rules in ${mainFile()} before you leave it like this.`;
  }
  if (now.main === other) { // this file is the reference
    const added = newRules(before, after).some((r) => !onlyImports(r.text));
    if (next.main === other) {
      return added ? `themis: the rules are in ${other}, which ${name} references. Write a rule meant for every tool in ${other}; keep in ${name} only what is for the tools that read ${name} alone.` : '';
    }
    // The text moves here when this file takes over the rules of the other, or is the one chosen to hold them.
    const moved = theirs !== null && (newRules(after, theirs).length === 0 || (name === mainFile() && added && hasOwnText(after, other)));
    if (!moved) {
      return `themis: this edit removes the reference to ${other} from ${name}, and the tools that read ${name} would lose the rules of ${other}. Keep the line @${other}.`;
    }
  }
  if (next.state !== 'copies' && next.state !== 'differ') return '';
  return `themis: after this edit ${name} and ${other} both hold rules, and themis does not copy one to the other. ` +
    'If your next step is not to replace one of them with its reference, load the themis:themis skill and follow its sync section.';
}

// Does the edit only move the pair towards one text and a reference? The text is then the other file's, or
// nothing but the reference to it, and no rule is new.
export function onlyMoves(file: string, after: string): boolean {
  const sibling = siblingOf(file);
  const theirs = sibling === null ? null : read(sibling);
  if (sibling === null || theirs === null) return false;
  if (sameText(after, theirs)) return true;
  const refs = imports(file, after);
  return refs.length === 1 && refs.every((p) => same(p, sibling)) && !hasOwnText(after, basename(sibling) as MainFile);
}
