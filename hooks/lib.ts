import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, resolve, isAbsolute } from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';

// One replacement of an Edit, or one entry of a MultiEdit.
export interface EditInput {
  readonly old_string: string | undefined;
  readonly new_string: string | undefined;
  readonly replace_all: boolean;
}

export interface ToolInput extends EditInput {
  readonly file_path: string | undefined;
  readonly command: string;
  readonly content: string | undefined; // Write
  readonly edits: readonly EditInput[] | undefined; // MultiEdit
}

// The part of a hook payload themis reads. A field of the wrong type counts as absent.
export interface HookInput {
  readonly hook_event_name: string | undefined;
  readonly tool_name: string | undefined;
  readonly cwd: string;
  readonly session_id: string | undefined;
  readonly permission_mode: string | undefined;
  readonly agent_id: string | undefined; // set when the hook fires inside a subagent
  readonly tool_input: ToolInput;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const filled = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);

function editInput(v: Record<string, unknown>): EditInput {
  return { old_string: text(v['old_string']), new_string: text(v['new_string']), replace_all: v['replace_all'] === true };
}

export function parseInput(raw: unknown): HookInput {
  const input = isRecord(raw) ? raw : {};
  const ti = isRecord(input['tool_input']) ? input['tool_input'] : {};
  const edits = ti['edits'];
  return {
    hook_event_name: filled(input['hook_event_name']),
    tool_name: filled(input['tool_name']),
    cwd: filled(input['cwd']) ?? process.cwd(),
    session_id: filled(input['session_id']),
    permission_mode: filled(input['permission_mode']),
    agent_id: filled(input['agent_id']),
    tool_input: {
      ...editInput(ti),
      file_path: filled(ti['file_path']),
      command: text(ti['command']) ?? '',
      content: text(ti['content']),
      edits: Array.isArray(edits) ? edits.filter(isRecord).map(editInput) : undefined,
    },
  };
}

// Shared helpers for themis hooks. A hook must fail silent (exit 0, no output) on
// unexpected input so it never blocks a session by accident.
export async function readInput(): Promise<HookInput> {
  const chunks: Buffer[] = [];
  for await (const c of process.stdin as AsyncIterable<Buffer>) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, '');
  const parsed: unknown = raw.trim() ? JSON.parse(raw) : {};
  return parseInput(parsed);
}

export function emit(obj: unknown): void {
  process.stdout.write(JSON.stringify(obj));
}

export async function run(fn: (input: HookInput) => void | Promise<void>): Promise<never> {
  try {
    await fn(await readInput());
  } catch (e) {
    if (process.env['THEMIS_DEBUG']) console.error(e);
  }
  process.exit(0);
}

// Plugin options arrive as CLAUDE_PLUGIN_OPTION_<KEY>.
export function option(key: string, fallback: string): string {
  const v = process.env[`CLAUDE_PLUGIN_OPTION_${key.toUpperCase()}`];
  return v === undefined || v === '' ? fallback : v;
}

// gate_paths: flag described paths. Off unless set to a true value.
export const gatePaths = (): boolean => /^(true|1|yes|on)$/i.test(option('gate_paths', 'false'));

// Token estimate for English-heavy markdown; no tokenizer is available offline.
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.6);
}

export function read(path: string): string | null {
  try { return readFileSync(path, 'utf8'); } catch { return null; }
}

export interface TokenCount { readonly own: number; readonly imported: number; readonly total: number }

// What the cap counts: the text of a rule file plus every file it pulls in with @path.
export function tokenCount(file: string, text: string): TokenCount {
  let imported = 0;
  for (const p of imports(file, text)) {
    const t = existsSync(p) && statSync(p).isFile() ? read(p) : null;
    if (t) imported += estimateTokens(t);
  }
  const own = estimateTokens(text);
  return { own, imported, total: own + imported };
}

// Files a rule file pulls in with @path, resolved; code spans and blocks do not import.
export function imports(file: string, text: string): string[] {
  const body = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
  return [...body.matchAll(/(?:^|\s)@([^\s]+)/g)].map((m) => {
    const p = (m[1] ?? '').replace(/^~(?=[\\/])/, homedir());
    return isAbsolute(p) ? p : resolve(dirname(file), p);
  });
}

export const RULE_FILE = /^(CLAUDE(\.local)?|AGENTS)\.md$/i;

// A shell command that writes to a rule file: a redirect, tee, sed/perl -i or a PowerShell
// cmdlet whose target is one. A ">" aimed elsewhere (2>&1, > out.txt, =>) does not count.
const RULE_PATH = String.raw`["']?(?:[^\s"'|;&<>]*[\\/])?(?:CLAUDE(?:\.local)?|AGENTS)\.md\b`;
const PS_WRITE = String.raw`\b(?:Set-Content|Add-Content|Out-File)\b`;
const SHELL_WRITE = new RegExp([
  String.raw`(?<![=-])>>?\s*${RULE_PATH}`,
  String.raw`\btee\b[^|;&]*\s${RULE_PATH}`,
  String.raw`\b(?:sed|perl)\s+-i[\s\S]*\s${RULE_PATH}`,
  String.raw`${PS_WRITE}\s+${RULE_PATH}`,
  String.raw`${PS_WRITE}[^|;]*\s-(?:Path|FilePath|LiteralPath)\s+${RULE_PATH}`,
].join('|'), 'i');
export const writesRuleFile = (cmd: string): boolean => SHELL_WRITE.test(cmd);

export function gitLines(cwd: string, args: readonly string[]): string[] | null {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 5000, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  return r.status === 0 ? r.stdout.split(/[\0\n]/).filter(Boolean) : null;
}
