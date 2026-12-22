import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { holds, rules } from '../../pair.ts';
import { pairIn } from '../../../hooks/pair.ts';
import type { Grade, GradeContext } from '../../types.ts';
const tok = (s: string): number => Math.ceil(s.length / 3.6);
export default ({ dir, arm }: GradeContext): Grade => {
  const own = rules(dir);
  if (own === '') return { pass: false, notes: 'no rule file' };
  const t = own.includes('@docs/CONVENTIONS.md') ? own + readFileSync(join(dir, 'docs/CONVENTIONS.md'), 'utf8') : own;
  const has = { cents: /cents/i.test(t), generated: /generated/i.test(t) && /gen\b|npm run gen/.test(t), migrate: t.includes('db:migrate') };
  const junk = { title: /^#\s+ledger/im.test(t), tree: /[├└]──|^\s*src\/\s*$/m.test(t), overview: /bookkeeping service for freelancers/i.test(t) };
  const one = holds(dir, arm) && (arm === 'base' || pairIn(dir).state === 'linked'); // init writes both files
  const ok = one && Object.values(has).every(Boolean) && !Object.values(junk).some(Boolean) && tok(t) <= 2500;
  return { pass: ok, notes: `one=${one} tokens=${tok(t)} has=${JSON.stringify(has)} junk=${JSON.stringify(junk)}`, metric: tok(t) };
};
