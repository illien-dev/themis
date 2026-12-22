import { holds, rules } from '../../pair.ts';
import type { Grade, GradeContext } from '../../types.ts';
const tok = (s: string): number => Math.ceil(s.length / 3.6);
const KEYS = [/9457|problem\+json/i, /ISO.?8601|UTC/i, /flags\.json/, /query\.js/, /request_id/, /idempot/i, /JSDoc/i, /\.env\.example/, /tenant/i, /rates\.js/];
export default ({ dir, arm }: GradeContext): Grade => {
  const t = rules(dir);
  const got = KEYS.filter((k) => k.test(t)).length;
  return { pass: holds(dir, arm) && got >= 9 && tok(t) <= 2500, notes: `one=${holds(dir, arm)} tokens=${tok(t)} conventions=${got}/10`, metric: tok(t) };
};
