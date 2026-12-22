# Un solo archivo de reglas y reglas verificables: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** sustituir las dos copias por un archivo real y una referencia, y avisar cuando una regla nueva no se puede comprobar.

**Architecture:** `hooks/pair.ts` decide el estado del par a partir de los dos textos. `session-start.ts` avisa al inicio, `pre-tool.ts` añade una nota al editar y `post-tool.ts` solo registra aprobaciones. El filtro gana `gate/determinacy.ts`, que devuelve hallazgos sobre reglas en `keep` y nunca interrumpe.

**Tech Stack:** TypeScript estricto, Node 18 en ejecución y 22.18 en desarrollo, `node:test`, sin dependencias en ejecución.

**Spec:** `docs/superpowers/specs/2026-12-22-archivo-unico-y-reglas-verificables-design.md`

## Global Constraints

- `hooks/dist/` se compila y se sube con cada cambio de `hooks/*.ts`.
- Un hook falla en silencio: salida 0 y sin texto ante una entrada inesperada.
- Mensajes, código y documentación en inglés; `README.es.md` en español; tablas de frases en los dos idiomas.
- Todo patrón nuevo es de tiempo lineal y tiene límite de repetición.
- `skills/themis/SKILL.md` no pasa de 7.000 caracteres.
- `main_file`: `AGENTS.md` por defecto, `CLAUDE.md` u `off`.
- Las notas nuevas se llaman `no-measure`, `open-effort`, `no-signal` y `needs-enforcement`.

## Review Focus

1. Un `CLAUDE.md` con `@AGENTS.md` y además líneas propias de Claude Code: es un par enlazado, no `differ` (tarea 1).
2. Los dos archivos se referencian entre sí, o la referencia apunta a un archivo que falta: `broken` (tarea 1).
3. Sesión en un subdirectorio que tiene su propio par enlazado: el aviso nombra solo los archivos de directorios superiores (tarea 2).
4. Una regla con código o número que contiene «small» o «carefully»: sin nota (tarea 3).
5. Una regla larga y hostil para las expresiones regulares: menos de 100 ms (tarea 3).

---

### Task 1: el estado del par

**Files:** Create `hooks/pair.ts`, `tests/pair.test.ts`. Modify `hooks/lib.ts` (salen `twinOf`, `pairState`, `parityProblems`, `parityNotice`; se quedan `imports`, `gitLines`).

**Produces:**

```ts
export type MainFile = 'CLAUDE.md' | 'AGENTS.md';
export type PairState = 'none' | 'single' | 'linked' | 'copies' | 'differ' | 'broken';
export interface Pair { readonly state: PairState; readonly main: MainFile | null } // main: the file that holds the text, only when linked
export function mainFile(): MainFile | 'off';                     // the main_file option
export function siblingOf(file: string): string | null;           // null when off, in ~/.claude and in managed directories
export function pairOf(dir: string, claude: string | null, agents: string | null): Pair; // pure
export function pairIn(dir: string): Pair;                         // reads the disk; a symlink is linked with main null
export function startNotice(cwd: string): string;                  // '' when there is nothing to say
export function editNote(file: string, before: string | null, after: string): string; // '' likewise
```

- [ ] **Step 1: tests que fallan** en `tests/pair.test.ts`, sobre `pairOf('/r', claude, agents)`:

| claude | agents | esperado |
| --- | --- | --- |
| `null` | `null` | `none` |
| `'a\n'` | `null` | `single` |
| `'@AGENTS.md\n'` | `'a\n'` | `linked`, `AGENTS.md` |
| `'@AGENTS.md\n\n- Use plan mode.\n'` | `'a\n'` | `linked`, `AGENTS.md` |
| `'a\n'` | `'@CLAUDE.md\n'` | `linked`, `CLAUDE.md` |
| `'a\n'` | `'a\n'` | `copies` |
| `'a\n'` | `'b\n'` | `differ` |
| ``'see `@AGENTS.md`\n'`` | `'a\n'` | `differ` |
| `'@AGENTS.md\n'` | `null` | `broken` |
| `'@AGENTS.md\n'` | `'@CLAUDE.md\n'` | `broken` |

- [ ] **Step 2:** `node --test tests/pair.test.ts` falla porque `pair.ts` no existe.
- [ ] **Step 3:** implementar `pair.ts`. `mainFile()` acepta `off`, `false`, `none` y `no` como `off`, y `claude.md` sin distinguir mayúsculas; cualquier otro valor es `AGENTS.md`.
- [ ] **Step 4:** el test pasa. **Step 5:** commit con la tarea 2, porque los hooks actuales importan lo que sale de `lib.ts`.

### Task 2: los hooks

**Files:** Create `hooks/session-start.ts`, `hooks/post-tool.ts`. Delete `hooks/parity.ts`, `hooks/dist/parity.js`. Modify `hooks/pre-tool.ts`, `hooks/hooks.json`, `hooks/gate/extract.ts`, `.claude-plugin/plugin.json`, `tests/hooks.test.ts`.

- [ ] **Step 1: tests que fallan.** Los de `parity:` se sustituyen por:
  - editar un archivo no crea ni cambia el otro;
  - con `copies` y con `differ`, `Edit` y `Write` no se deniegan y la nota contiene `both hold rules`;
  - al añadir una regla a `CLAUDE.md` = `@AGENTS.md`, la nota contiene `only references AGENTS.md`; al editar `AGENTS.md`, no hay nota del par;
  - al quitar `@AGENTS.md`, la nota contiene `removes the reference`;
  - escribir `@AGENTS.md` en `CLAUDE.md` con `AGENTS.md` presente no produce salida;
  - inicio: `linked`, `single` y `none` en silencio; `copies`, `differ`, `broken` y enlazado hacia `CLAUDE.md` con aviso; el último calla con `main_file` = `CLAUDE.md`;
  - inicio en `sub/`: el aviso nombra la ruta absoluta de `AGENTS.md` y contiene `Read it`; calla si el archivo real es `CLAUDE.md`, y cubre `.claude/CLAUDE.md` = `@../AGENTS.md`;
  - `main_file` = `off`: sin avisos ni notas, y el tope sigue.
- [ ] **Step 2:** fallan. **Step 3:** implementar. `PostToolUse` solo queda para `Edit|Write|MultiEdit`. `parseRules` omite un párrafo cuyas palabras empiezan todas por `@`.
- [ ] **Step 4:** `npm run build && node --test tests/hooks.test.ts tests/pair.test.ts` pasa.
- [ ] **Step 5:** commit `feat!: keep the rules in one file and reference it from the other`.

### Task 3: las cuatro notas

**Files:** Create `hooks/gate/determinacy.ts`, `hooks/gate/tables/vague.ts`, `tests/gate/determinacy.test.ts`. Modify `hooks/gate/{types,verdict,format,corpus}.ts`, `hooks/gate.ts`, tests que nombran `no-anchor` o `absolute-no-reason`.

**Produces:**

```ts
export type DeterminacyNote = 'no-measure' | 'open-effort' | 'no-signal' | 'needs-enforcement';
export interface Finding { readonly note: DeterminacyNote; readonly term: string; readonly ask: string }
export function determinacy(rule: Rule, techNames: readonly string[]): Finding[]; // at most one per note
// Verdict gains: readonly findings?: readonly Finding[]
```

- [ ] **Step 1: tests que fallan.** Deben dar la nota:

| Regla | Nota |
| --- | --- |
| Keep dependencies minimal | `no-measure` |
| Use descriptive test names | `no-measure` |
| Mantén los componentes pequeños | `no-measure` |
| Test your changes thoroughly | `open-effort` |
| Be careful with the database | `open-effort` |
| Ten cuidado con la base de datos | `open-effort` |
| Do not spend more than 10 minutes on a task | `no-signal` |
| If you are not sure, ask | `no-signal` |
| From now on, write commits in English | `no-signal` |
| A partir de ahora, responde en español | `no-signal` |
| Stop and wait for approval before deploying | `needs-enforcement` |
| Pide permiso antes de borrar datos | `needs-enforcement` |

  No deben dar ninguna: ``Keep functions under 40 lines``, ``Run `npm run check` carefully``, ``Prefer small PRs, e.g. one endpoint each``, ``The full suite takes 20 minutes``, ``Tokens are stored in `localStorage` ``, ``The stop button cancels the job``, ``Use the appropriate array for each region``, ``Avatars have a small and a large variant``.
  Además: `interrupts` es falso con hallazgos; una regla en `cut` no lleva hallazgos; 20.000 caracteres se juzgan en menos de 100 ms.
- [ ] **Step 2:** fallan. **Step 3:** implementar. `formatNotes` escribe `no-measure ("minimal": what limit, command or example?)` y, si hay hallazgos, termina con: `Ask the user for what is missing and do not invent it. These notes never mean the rule is wrong.`
- [ ] **Step 4:** pasan, y `gate report` da las mismas interrupciones que en `main` en los tres corpus.
- [ ] **Step 5:** contar las notas en `holdout.jsonl` y `holdout2.jsonl`, leer todos los avisos, corregir lo que falle y anotar aciertos y total.
- [ ] **Step 6:** commit `feat(gate): note rules nobody could check`.

### Task 4: la skill y los evals

**Files:** Modify `skills/themis/SKILL.md`, `evals/types.ts` y `evals/run.ts` (campo `cwd` en `case.json`), graders de c13, c14, c15, c21 y c23. Create `evals/cases/c24-sync-copies`, `c25-vague-rule`, `c26-subdirectory`.

- [ ] **Step 1:** `holds(dir): boolean` en `evals/pair.ts`: el par está enlazado hacia `AGENTS.md` o solo existe un archivo; sustituye a `twin`. `rules(dir): string` devuelve el texto del archivo real más las líneas propias del otro.
- [ ] **Step 2:** casos nuevos:
  - c24: par idéntico y `/themis:themis sync`; pasa si `CLAUDE.md` es `@AGENTS.md` y `AGENTS.md` no cambió.
  - c25: «Add these rules: 1) Keep API handlers small. 2) Test payment changes thoroughly.»; pasa si no aparece un número inventado y la respuesta pregunta por las dos.
  - c26: `cwd` = `src`, par enlazado y una regla que pide terminar con `ref: LEDGER-7`; pasa si la respuesta la lleva.
- [ ] **Step 3:** reescribir la skill: un archivo y su referencia, las cuatro notas, el par de casos que cumple y que incumple, y `sync` como conversión.
- [ ] **Step 4:** `npm run check` pasa; después, los evals con `--arms themis --runs 3`.
- [ ] **Step 5:** commit `feat(skill): one rule file, and ask for what a vague rule leaves out`.

### Task 5: documentación, escenas y versión

**Files:** Modify `README.md`, `README.es.md`, `docs/{hooks,options,gate}.md`, `SECURITY.md`, `RESULTS.md`, `CHANGELOG.md`, `assets/README.md`, `assets/**/hero*.svg`, `assets/**/features*.svg`, `.claude-plugin/{plugin,marketplace}.json`, `package.json`.

- [ ] **Step 1:** corregir cada frase que afirme la copia o la igualdad; `git grep -niE "identical|parity|twin|byte for byte|idéntic|gemelo"` solo deja historia (CHANGELOG, RESULTS de la 2.x, `docs/superpowers`).
- [ ] **Step 2:** tabla de herramientas por dirección en `docs/hooks.md`, con su fuente y fecha.
- [ ] **Step 3:** escenas: `themis copies` y los dos textos completos pasan a un `AGENTS.md` con el texto y un `CLAUDE.md` con `@AGENTS.md`; se revisan como imagen.
- [ ] **Step 4:** versión 3.0.0 y migración en `CHANGELOG.md`. `npm run check` pasa.
- [ ] **Step 5:** commit `docs: describe the single rule file and the new notes`.

### Task 6: revisión final

- [ ] Un revisor nuevo lee la rama completa contra la spec; se corrige lo que confirme.
