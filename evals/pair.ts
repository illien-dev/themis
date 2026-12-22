// What the graders ask about CLAUDE.md and AGENTS.md: does one file hold the rules, and which rules.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pairIn } from '../hooks/pair.ts';

const text = (dir: string, name: string): string => { const p = join(dir, name); return existsSync(p) ? readFileSync(p, 'utf8') : ''; };

// One text: a single file, or AGENTS.md with the rules and CLAUDE.md referencing it. Not asked of the arm without the plugin.
export function holds(dir: string, arm: string): boolean {
  if (arm === 'base') return true;
  const { state, main } = pairIn(dir);
  return state === 'single' || (state === 'linked' && main === 'AGENTS.md');
}

// Every rule a reader of CLAUDE.md gets: its own lines and those of the file it references.
export function rules(dir: string): string {
  const [claude, agents] = [text(dir, 'CLAUDE.md'), text(dir, 'AGENTS.md')];
  if (claude === '') return agents;
  return pairIn(dir).main === 'AGENTS.md' ? `${agents}\n${claude.replace(/^@(?:\.\/)?AGENTS\.md\s*$/m, '')}` : claude;
}
