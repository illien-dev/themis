// PostToolUse on Edit/Write/MultiEdit of a rule file: remember the rules the user approved when the gate asked.
import { basename, resolve } from 'node:path';
import type { HookInput } from './lib.ts';
import { gatePaths, read, RULE_FILE, run } from './lib.ts';
import { pendingKey, recordAccepted, takePending } from './gate/accepted.ts';
import { parseRules } from './gate/extract.ts';
import { readFacts } from './gate/facts.ts';
import { ruleHash } from './gate/text.ts';
import { contextFor, judgeAll } from './gate/verdict.ts';

// Only the pending rules that are in the file now count, and only in a repository: outside one there is
// no project to keep `.claude/themis-accepted.json` in.
function recordApproved(input: HookInput, file: string): void {
  const hashes = takePending(pendingKey(input.session_id ?? '', file));
  if (hashes === null) return;
  const facts = readFacts(file);
  if (!facts.inRepo) return;
  const verdicts = judgeAll(parseRules(read(file) ?? ''), facts, contextFor(facts, { paths: gatePaths() })).filter((v) => hashes.includes(ruleHash(v.rule.text)));
  recordAccepted(facts.root, verdicts, new Date().toISOString().slice(0, 10));
}

await run((input) => {
  const path = input.tool_input.file_path;
  if (path !== undefined && RULE_FILE.test(basename(path))) recordApproved(input, resolve(input.cwd, path));
});
