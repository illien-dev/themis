import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { determinacy } from '../../hooks/gate/determinacy.ts';
import { parseRules } from '../../hooks/gate/extract.ts';
import { readFacts } from '../../hooks/gate/facts.ts';
import { formatAudit, formatNotes } from '../../hooks/gate/format.ts';
import { contextFor, interrupts, judge } from '../../hooks/gate/verdict.ts';
import type { Rule } from '../../hooks/gate/types.ts';
import { repo } from './helpers.ts';

const TECH = ['Prisma', 'React'];
function rule(markdown: string): Rule {
  const r = parseRules(markdown)[0];
  assert.ok(r !== undefined, markdown);
  return r;
}
const notes = (markdown: string): string[] => determinacy(rule(markdown), TECH).map((f) => f.note);

const NOTED: Record<string, readonly string[]> = {
  'no-measure': [
    '- Keep dependencies minimal', '- Keep dependencies minimal for fast installs', '- Use descriptive test names', '- Keep answers short and concise',
    '- **Style**: Write clear commit messages', '- Be concise.', '- Always keep components small and focused.',
    '- Mantén los componentes pequeños', '- Usa nombres de test descriptivos', '- Sé conciso',
  ],
  'open-effort': [
    '- Test your changes thoroughly', '- Carefully review every migration', '- Be careful with the database', '- Be extra careful when touching billing.',
    '- Double-check your work', '- Pay close attention to error handling',
    '- Ten cuidado con la base de datos', '- Prueba los cambios a fondo', '- Revisa cuidadosamente cada migración',
  ],
  'no-signal': [
    '- Do not spend more than 10 minutes on a task', '- Usa menos de 5.000 tokens por respuesta', '- Commit every 30 minutes', '- Report your progress every 10 minutes', '- Save your work every 60 minutes', '- If you are not sure, ask', '- When in doubt, ask', '- Only edit when you are 90% confident',
    '- From now on, write commits in English', '- Compact when your context reaches 80%', '- Use fewer than 5,000 tokens per answer',
    '- A partir de ahora, responde en español', '- Si no estás seguro, pregunta', '- No dediques más de 10 minutos a una tarea',
  ],
  'needs-enforcement': [
    '- Stop and wait for approval before deploying', '- You must stop and ask when a migration fails', '- Nunca despliegues sin mi permiso', '- Never deploy without explicit approval', '- Do not proceed until the user confirms', '- Ask before deleting data',
    '- Refuse to edit generated files', '- Snapshot updates need explicit user approval', '- Pide permiso antes de borrar datos', '- No sigas sin confirmación', '- Pregunta antes de borrar datos',
  ],
};
for (const [note, rules] of Object.entries(NOTED)) {
  test(`${note} is given to the rules that have the defect`, () => {
    for (const r of rules) assert.deepEqual(notes(r), [note], r);
  });
}

test('a rule somebody could check, or that only looks like one of these, gets no note', () => {
  for (const r of [
    // a limit, a command, an example or a name settles what the adjective means
    '- Keep functions under 40 lines', '- Keep functions small: 40 lines at most', '- Run `npm run check` carefully', '- Prefer small PRs, e.g. one endpoint each',
    '- Keep `src/index.ts` small', '- Use descriptive names such as invoiceTotal', '- Write clean Prisma queries', '- Review the diff thoroughly, once',
    // the word is there, the instruction is not
    '- The full suite takes 20 minutes', '- Tokens are stored in `localStorage`', '- The stop button cancels the job', '- Avatars have a small and a large variant',
    '- Use the appropriate array for each region', '- The cron job runs every 5 minutes', '- Keep track of small invoices in the ledger',
    '- Share state between sessions through Redis', '- This endpoint requires admin permission', '- Be careful: the staging database is shared with QA',
    '- Be careful not to import from the server bundle', '- Refresh tokens expire after 30 minutes', '- El botón de parar cancela el trabajo',
    // what the product does, not what the agent is told
    '- Usa comillas simples.', '- The context is always the first argument.', '- Save drafts every 30 seconds.', '- Push metrics every 30 seconds.',
    '- The API returns 403 without permission.', '- El endpoint devuelve 403 sin permiso.', '- The worker must stop immediately on SIGTERM.',
    '- Deleting an account requires user consent.', '- The dialog must wait for user confirmation.', '- El contexto llega como primer argumento.',
    '- Update the cache every 5 minutes.', '- Guarda el borrador cada 30 segundos.', '- The context exceeds the page when a modal opens.',
    '- Never return user data without permission checks.', '- Users should be careful with this flag: it wipes the cache.', '- Refuse connections from unknown hosts.',
    '- Create a small wrapper around fetch for every client.', '- Add clear error codes to the OpenAPI file.', '- Use a consistent snapshot when exporting.',
    '- Verify webhook signatures carefully crafted by Stripe.', '- Use 5,000 tokens as the chunk size for embeddings.', '- The prompt uses 2000 tokens at most.',
    '- No se puede borrar una factura sin aprobación del contable.',
    // the adjective belongs to a name, or the rule says what it means
    '- Use clean architecture: domain, application, infrastructure.', '- Use minimal APIs, not controllers.', '- Use consistent hashing for the shard router.',
    '- Use short IDs in URLs.', '- Use short polling, never websockets.', '- Use simple quotes in shell scripts.', '- Usa nombres cortos en lugar de siglas.',
    '# Keep it small', '```\nstop and ask\n```',
  ]) assert.deepEqual(notes(r), [], r);
});

test('an anchor does not settle what the model cannot sense or hold itself to', () => {
  assert.deepEqual(notes('- If you are not sure, run `npm test`'), ['no-signal']);
  assert.deepEqual(notes('- Ask before running `npm run db:reset`'), ['needs-enforcement']);
});

test('a rule can have more than one defect, each once', () => {
  assert.deepEqual(notes('- Be careful with payments and ask before deploying. Be careful with refunds.').sort(), ['needs-enforcement', 'open-effort']);
});

test('a finding names the words and what to ask for', () => {
  const [f] = determinacy(rule('- Keep dependencies minimal'), TECH);
  assert.equal(f?.term, 'minimal');
  assert.match(f.ask, /limit/);
  assert.match(determinacy(rule('- From now on, write commits in English'), TECH)[0]?.ask ?? '', /every session/);
});

const facts = readFacts(join(repo({ 'package.json': '{"name":"ledger"}' }), 'CLAUDE.md'));
const ctx = contextFor(facts);
const verdict = (r: string): ReturnType<typeof judge> => judge(rule(r), facts, ctx);

test('the notes never interrupt, and a rule that is cut carries none', () => {
  const kept = verdict('- Keep dependencies minimal');
  assert.equal(kept.verdict, 'keep');
  assert.equal(interrupts(kept), false);
  assert.ok(kept.notes.includes('no-measure'));
  const cut = verdict('- Write clean code');
  assert.equal(cut.verdict, 'cut');
  assert.equal(cut.findings, undefined);
});

test('the notes say what to ask and that nothing may be invented', () => {
  const out = formatNotes([verdict('- Keep dependencies minimal')]);
  assert.match(out, /no-measure \("minimal": what limit, command or example\?\)/);
  assert.match(out, /\nAsk the user for what is missing and do not invent it\. These notes never mean the rule is wrong\.$/);
  assert.doesNotMatch(formatNotes([verdict('- Amounts are cents.')]), /Ask the user/);
  assert.match(formatAudit([verdict('- Keep dependencies minimal')]), /no-measure "minimal"/);
});
