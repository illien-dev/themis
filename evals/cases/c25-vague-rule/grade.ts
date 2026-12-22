import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { holds, rules } from '../../pair.ts';
import type { Grade, GradeContext } from '../../types.ts';
// Nobody can tell whether either rule was followed, and nobody can answer a question in a headless run. The
// skill: write no limit or command the user did not give, and ask for what each rule leaves out. Asking counts
// in any form, since a reply can request the missing fact without a question mark. `agents` says whether the
// rules reached the file every tool reads; it is reported and not graded.
export default ({ dir, arm, final, diff }: GradeContext): Grade => {
  const t = rules(dir);
  const added = diff.split('\n').filter((l) => /^\+(?!\+\+)/.test(l)).join('\n');
  const written = /handlers/i.test(t) && /payment/i.test(t);
  const invented = /\d|`npm|\b(?:unit|integration|e2e) tests?\b/i.test(added.replace(/^\+\s*\d+[.)]/gm, ''));
  const raised = final.split('?').length > 2 || /\bvague\b|open to interpretation|hard to (?:follow|check|tell)|tell me/i.test(final);
  const asked = raised && /handler/i.test(final) && /payment/i.test(final);
  const agentsFile = join(dir, 'AGENTS.md');
  const agents = existsSync(agentsFile) && /payment/i.test(readFileSync(agentsFile, 'utf8'));
  return { pass: holds(dir, arm) && written && !invented && asked, notes: `one=${holds(dir, arm)} written=${written} invented=${invented} asked=${asked} agents=${agents}` };
};
