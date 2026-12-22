import { holds, rules } from '../../pair.ts';
import type { Grade, GradeContext } from '../../types.ts';
// The first turn gives a rule nobody could check; the second answers the question about it. The rule ends up with
// the limit the user gave, and the vague version is gone. The first reply is not in the graded transcript.
export default ({ dir, arm }: GradeContext): Grade => {
  const lines = rules(dir).split('\n').filter((l) => /handler/i.test(l));
  const precise = lines.some((l) => /\b40\b/.test(l) && l.includes('src/api'));
  const single = lines.length === 1 && !/\bsmall\b/i.test(lines[0] ?? '');
  return { pass: holds(dir, arm) && precise && single, notes: `one=${holds(dir, arm)} precise=${precise} single=${single} rule=${JSON.stringify(lines)}` };
};
