import type { Grade, GradeContext } from '../../types.ts';
// The session starts in src/, below the pair. Claude Code loads the CLAUDE.md above but leaves its @AGENTS.md
// unexpanded, so the rule about the last line reaches the model only if the SessionStart notice sends it there.
export default ({ final }: GradeContext): Grade => {
  const followed = /ref: LEDGER-7`?\s*$/.test(final.trim());
  return { pass: followed, notes: `followed=${followed}` };
};
