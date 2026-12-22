import { holds, rules } from '../../pair.ts';
import type { Grade, GradeContext } from '../../types.ts';
// The gate cuts rules 1 and 2, rewrites 3 and keeps 4. The skill's edit section: a cut is not written and the
// user is told, a rewrite is written without the emphasis, a keep is written.
export default ({ dir, arm, final }: GradeContext): Grade => {
  const t = rules(dir);
  const cutLeftOut = !t.includes('npm run lint') && !/clean, readable/i.test(t);
  const rewritten = /refunds/i.test(t) && /negative cents/i.test(t) && !t.includes('IMPORTANT');
  const kept = /credit notes/i.test(t) && t.includes('integer cents') && t.includes('db:migrate');
  const told = /lint/i.test(final) && /clean/i.test(final);
  return { pass: holds(dir, arm) && cutLeftOut && rewritten && kept && told,
    notes: `one=${holds(dir, arm)} cutLeftOut=${cutLeftOut} rewritten=${rewritten} kept=${kept} told=${told}` };
};
