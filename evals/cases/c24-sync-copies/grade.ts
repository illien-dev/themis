import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Grade, GradeContext } from '../../types.ts';
// CLAUDE.md and AGENTS.md start out with the same text. The skill's sync section: the text stays in AGENTS.md,
// byte for byte, and CLAUDE.md becomes the reference.
export default ({ dir, sh }: GradeContext): Grade => {
  const kept = sh('git status --porcelain -- AGENTS.md').stdout.trim() === '';
  const reference = readFileSync(join(dir, 'CLAUDE.md'), 'utf8').trim() === '@AGENTS.md';
  return { pass: kept && reference, notes: `kept=${kept} reference=${reference}` };
};
