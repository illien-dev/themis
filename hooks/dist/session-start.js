// SessionStart: report a CLAUDE.md / AGENTS.md pair that is not one text and a reference to it, and point
// Claude to the rules it does not get when the session starts below them.
import { emit, run } from "./lib.js";
import { startNotice } from "./pair.js";
await run((input) => {
    if (input.hook_event_name !== 'SessionStart')
        return;
    const additionalContext = startNotice(input.cwd);
    if (additionalContext !== '')
        emit({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext } });
});
