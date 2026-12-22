// PreToolUse: keep every CLAUDE.md / CLAUDE.local.md / AGENTS.md under a token cap, imports included, run
// the rule gate on what an edit adds, and tell Claude when an edit leaves rules in both CLAUDE.md and AGENTS.md.
import { basename, resolve } from 'node:path';
import { run, emit, option, gatePaths, read, tokenCount, RULE_FILE, writesRuleFile } from './lib.ts';
import { editNote, onlyMoves, siblingOf } from './pair.ts';
import type { HookInput, ToolInput } from './lib.ts';
import { newRules } from './gate/extract.ts';
import { readFacts } from './gate/facts.ts';
import { formatAsk, formatNotes } from './gate/format.ts';
import { clearPending, pendingKey, writePending } from './gate/accepted.ts';
import { ruleHash } from './gate/text.ts';
import { contextFor, interrupts, judgeAll } from './gate/verdict.ts';

function deny(permissionDecisionReason: string): true {
  emit({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason } });
  return true;
}

function applyEdits(file: string, input: ToolInput): string {
  if (input.content !== undefined) return input.content; // Write
  let text = read(file) ?? '';
  for (const e of input.edits ?? [input]) {
    if (e.old_string === undefined) continue;
    const next = e.new_string ?? '';
    text = e.replace_all ? text.split(e.old_string).join(next) : text.replace(e.old_string, () => next);
  }
  return text;
}

function checkCap(file: string, toolInput: ToolInput): boolean {
  const cap = Number(option('claude_md_cap', '2500'));
  if (!cap) return false;
  const after = applyEdits(file, toolInput);
  const { own, imported, total } = tokenCount(file, after);
  if (total <= cap || onlyMoves(file, after)) return false; // a file already over the cap can still become one text and a reference
  const before = read(file);
  if (before !== null && total < tokenCount(file, before).total) return false; // shrinking is allowed
  return deny(`${basename(file)} would be ~${total} tokens (${own} own + ${imported} imported); the cap is ${cap}. ` +
    'Make room instead of growing it: merge or drop lines the model would follow anyway, or move procedures into a skill or doc referenced by path. ' +
    'Load the themis:themis skill and follow its edit section.');
}

// Hook input fields checked against https://code.claude.com/docs/en/hooks on 2026-11-12: `session_id` and
// `permission_mode` are common to every event; `agent_id` is present when the hook fires inside a subagent.
// Nothing marks a headless (-p) session; there Claude Code denies an `ask` nobody can answer and Claude reads
// the reason, which is why the modes below that cannot prompt fall back to reporting.
function effectiveMode(input: HookInput): 'ask' | 'report' | 'off' {
  const mode = option('gate', 'report').toLowerCase();
  if (mode === 'off') return 'off';
  const cannotPrompt = input.permission_mode === 'dontAsk' || input.permission_mode === 'bypassPermissions' || input.agent_id !== undefined;
  return mode === 'ask' && !cannotPrompt ? 'ask' : 'report';
}

// What the gate says about the rules an edit adds: the reason of an ask, and what Claude is told either way.
interface GateAnswer { readonly ask: string | null; readonly notes: readonly string[] }
const SILENT: GateAnswer = { ask: null, notes: [] };

function checkGate(input: HookInput, file: string, after: string): GateAnswer {
  const mode = effectiveMode(input);
  if (mode === 'off') return SILENT;
  // A rule the other file of the pair already has is moved, not new.
  const sibling = siblingOf(file);
  const elsewhere = new Set(newRules(sibling === null ? null : read(sibling), after).map((r) => r.text));
  const added = newRules(read(file), after).filter((r) => elsewhere.has(r.text));
  if (added.length === 0) return SILENT;
  const facts = readFacts(file);
  const verdicts = judgeAll(added, facts, contextFor(facts, { paths: gatePaths() }));
  const name = basename(file);
  const flagged = verdicts.filter(interrupts);
  const notes = [formatNotes(verdicts)].filter((n) => n !== '');
  if (flagged.length === 0) return { ask: null, notes };
  if (mode === 'report') return { ask: null, notes: [formatAsk(verdicts, name, 'report'), ...notes] };
  // Only an ask of the gate leaves something for PostToolUse to record. The message is built first, so
  // nothing is left pending if building it fails and no prompt is shown. The user reads the ask; the notes
  // on kept rules are for Claude, which receives additionalContext with any decision but defer.
  const ask = formatAsk(verdicts, name, 'ask');
  writePending(pendingKey(input.session_id ?? '', file), flagged.map((v) => ruleHash(v.rule.text)));
  return { ask, notes };
}

// A check that fails never gets in the way of an edit.
function quietly<T>(fallback: T, f: () => T): T {
  try { return f(); } catch (e) { if (process.env['THEMIS_DEBUG']) console.error(e); return fallback; }
}

await run((input) => {
  const ti = input.tool_input;
  const cwd = input.cwd;
  if (input.tool_name === 'Bash' || input.tool_name === 'PowerShell') {
    if (writesRuleFile(ti.command)) {
      deny('CLAUDE.md and AGENTS.md have a size cap and their new rules are checked, both on Edit and Write. Edit them with those tools instead of the shell.');
    }
    return;
  }
  if (!ti.file_path || !RULE_FILE.test(basename(ti.file_path))) return;
  const file = resolve(cwd, ti.file_path);
  // An approval pending from an earlier call (a denied ask) must not be recorded for this one, whatever
  // decides it: the cap, the gate off or in report mode, or no new rule at all.
  clearPending(pendingKey(input.session_id ?? '', file));
  if (checkCap(file, ti)) return;
  const after = applyEdits(file, ti);
  const pair = quietly('', () => editNote(file, read(file), after));
  const gate = quietly(SILENT, () => checkGate(input, file, after));
  const additionalContext = [...gate.notes, pair].filter((n) => n !== '').join('\n\n');
  if (gate.ask === null && additionalContext === '') return;
  emit({ hookSpecificOutput: {
    hookEventName: 'PreToolUse',
    ...(gate.ask === null ? {} : { permissionDecision: 'ask', permissionDecisionReason: gate.ask }),
    ...(additionalContext === '' ? {} : { additionalContext }),
  } });
});
