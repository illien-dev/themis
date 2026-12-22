// PostToolUse on Edit/Write/MultiEdit of a rule file: remember the rules the user approved when the gate asked.
import { basename, resolve } from 'node:path';
import { gatePaths, read, RULE_FILE, run } from "./lib.js";
import { pendingKey, recordAccepted, takePending } from "./gate/accepted.js";
import { parseRules } from "./gate/extract.js";
import { readFacts } from "./gate/facts.js";
import { ruleHash } from "./gate/text.js";
import { contextFor, judgeAll } from "./gate/verdict.js";
// Only the pending rules that are in the file now count, and only in a repository: outside one there is
// no project to keep `.claude/themis-accepted.json` in.
function recordApproved(input, file) {
    const hashes = takePending(pendingKey(input.session_id ?? '', file));
    if (hashes === null)
        return;
    const facts = readFacts(file);
    if (!facts.inRepo)
        return;
    const verdicts = judgeAll(parseRules(read(file) ?? ''), facts, contextFor(facts, { paths: gatePaths() })).filter((v) => hashes.includes(ruleHash(v.rule.text)));
    recordAccepted(facts.root, verdicts, new Date().toISOString().slice(0, 10));
}
await run((input) => {
    const path = input.tool_input.file_path;
    if (path !== undefined && RULE_FILE.test(basename(path)))
        recordApproved(input, resolve(input.cwd, path));
});
