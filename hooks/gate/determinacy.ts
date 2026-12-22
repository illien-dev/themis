import { hasAnchor, spans } from './text.ts';
import { VAGUE } from './tables/vague.ts';
import type { DeterminacyNote, Finding, Rule } from './types.ts';

// Could somebody who reads the diff or the session say whether this rule was followed?
// This finds four defects that say no, or not by the text alone. It proves nothing about a rule it is silent on.

const MAX_CHARS = 4000; // what is read of a rule
const MAX_WORDS = 25; // a longer rule usually says elsewhere what its adjective means
const LIST_MARKER = /^\s*(?:[-*+]|\d+[.)])\s+/;
const LABEL = /^\*\*[^*\n]{1,60}\*\*\s*:?\s*/;
const QUOTED = /"[^"\n]{1,200}"|\u201c[^\u201d\n]{1,200}\u201d|\u00ab[^\u00bb\n]{1,200}\u00bb/;
const EXAMPLE = /\b(?:e\.g|i\.e|for\s+example|for\s+instance|such\s+as|that\s+is|por\s+ejemplo|es\s+decir|tal(?:es)?\s+como)\b/i;
// "minimal APIs, not controllers", "clean architecture: domain, application": the rule goes on to say which.
const CONTRAST = /[:(]|(?<![\p{L}])(?:not|instead\s+of|rather\s+than|en\s+(?:lugar|vez)\s+de)(?![\p{L}])/iu;
// Names with one of the adjectives in them.
const NAMES = /\b(?:clean\s+architecture|minimal\s+apis?|consistent\s+(?:hashing|reads?)|simple\s+(?:queue|storage|tokenizer)|short\s+(?:ids?|urls?|links?|codes?|hash(?:es)?|flags?|options?|polling)|simple\s+quotes?|clear\s+text|small\s+caps)\b/i;
const COUNT = /\d|(?<![\p{L}])(?:one|two|three|single|once|un[oa]?|dos|tres|sol[oa])(?![\p{L}])/iu;
const SENTENCES = /[.!?]\s+\S/;

// An adjective is the only criterion when nothing else in the rule can settle it.
function settled(note: DeterminacyNote, text: string, techNames: readonly string[]): boolean {
  if (note === 'no-measure') {
    return hasAnchor(text, techNames) || CONTRAST.test(text) || NAMES.test(text) || COUNT.test(text) || QUOTED.test(text) || EXAMPLE.test(text)
      || SENTENCES.test(text) || text.split(/\s+/, MAX_WORDS + 1).length > MAX_WORDS;
  }
  // Effort ends when a command, a number or an example says where.
  if (note === 'open-effort') return spans(text).length > 0 || COUNT.test(text) || QUOTED.test(text) || EXAMPLE.test(text);
  return false; // naming a command gives the model neither a clock nor the discipline to stop
}

export function determinacy(rule: Rule, techNames: readonly string[]): Finding[] {
  if (rule.kind === 'heading' || rule.kind === 'code') return [];
  const text = rule.text.slice(0, MAX_CHARS).replace(LIST_MARKER, '').replace(LABEL, '');
  const prose = text.replace(/`[^`\n]*`/g, '`'); // what is quoted as code is not an instruction
  const found = new Map<DeterminacyNote, Finding>();
  for (const { note, pattern, ask } of VAGUE) {
    if (found.has(note)) continue;
    const m = pattern.exec(prose);
    if (m === null || settled(note, text, techNames)) continue;
    const words = (m.slice(1) as (string | undefined)[]).find((g) => g !== undefined) ?? m[0];
    found.set(note, { note, term: words.replace(/^[\s.;:,\u2013\u2014-]+/, '').replace(/\s+/g, ' ').trim(), ask });
  }
  return [...found.values()];
}
