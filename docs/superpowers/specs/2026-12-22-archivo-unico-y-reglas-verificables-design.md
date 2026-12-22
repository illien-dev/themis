# Un solo archivo de reglas y reglas verificables: diseño

Fecha: 2026-12-22 · Estado: aprobado · Versión objetivo: themis 3.0.0

Investigación de respaldo: el informe «Reglas verificables para modelos frontera» y sus notas, guardados fuera del repositorio.

## Intención

themis mantiene hoy dos archivos con los mismos bytes: los copia, los compara y bloquea ediciones cuando difieren. Es la parte más grande de los hooks y no mejora ninguna regla. Se quiere un solo archivo con el texto y otro que lo referencie, y dedicar el plugin a lo que aporta: que cada regla nueva sea una que el modelo pueda cumplir y alguien pueda comprobar.

## Objetivos

- Un archivo real y una referencia. Por defecto `AGENTS.md` tiene el texto y `CLAUDE.md` contiene `@AGENTS.md`; una opción permite lo contrario.
- Eliminar la copia, la comparación tras cada comando y los bloqueos por diferencia.
- Avisar de cuatro defectos de una regla con comprobaciones fijas, y que la skill pida el dato que falta.

## No objetivos

- Bloquear o recortar una regla por vaga. De 14 reglas vagas halladas en los corpus, 10 están etiquetadas `keep`.
- Preguntar a un modelo si una regla es ambigua: en las pruebas publicadas queda cerca del azar.
- El experimento de la misma regla vaga y concreta (84-196 dólares por modelo).
- Pasar `ask` a valor por defecto.

## Antiobjetivos

- Que un usuario crea que una regla está aprobada porque ninguna comprobación saltó.
- Que una herramienta se quede sin reglas sin que nadie lo diga.

## Hechos que condicionan el diseño

Comprobado en local el 2026-12-22 con Claude Code 2.1.356 y codex-cli 0.173.0:

| Disposición | Resultado |
| --- | --- |
| `CLAUDE.md` = `@AGENTS.md`, sesión en la raíz | Claude recibe las reglas |
| La misma, sesión en un subdirectorio | Claude no las recibe (0 de 3) |
| La misma, con un aviso `SessionStart` que pide leer `AGENTS.md` | Las cumple (3 de 3) |
| Solo `AGENTS.md`, sin `CLAUDE.md` | Claude no las recibe (0 de 4) |
| `AGENTS.md` = `@CLAUDE.md` | Codex recibe ese texto literal y ninguna regla |

Kimi, opencode, Zed, Cline y Roo Code tampoco expanden `@ruta`, según su código.

## Enfoques

1. **Archivo real más referencia, comprobaciones como nota (elegido).** Elimina la divergencia. A cambio depende de que Claude Code expanda la referencia, y necesita el aviso para subdirectorios.
2. **Mantener las copias como opción.** No tiene fallos de importación, pero conserva todo el código que se quiere quitar.
3. **Bloquear las reglas vagas.** La mejor lista acertó 14 de 21 avisos (67 %), en un recuento no ciego; el umbral del proyecto para interrumpir es 95 %.

El usuario eligió el 1, con `AGENTS.md` como principal.

## Diseño

### El par de archivos

La opción `parity` desaparece y entra `main_file`: `AGENTS.md` (por defecto), `CLAUDE.md` u `off`.

Estados de un directorio: `none`, `single`, `linked` (uno importa al otro, o es un enlace simbólico), `copies`, `differ` y `broken` (la referencia apunta a un archivo que no existe, o los dos solo se referencian entre sí).

**Al iniciar sesión** (también tras `/clear`, `resume` y compactación) themis avisa de:

- `copies` y `differ`: hay dos archivos con reglas y themis ya no copia uno sobre otro;
- `broken`: nadie recibe reglas;
- `linked` hacia `CLAUDE.md` cuando `main_file` es `AGENTS.md`: las herramientas que no expanden `@ruta` no ven reglas;
- sesión abierta por debajo de un directorio cuyo `CLAUDE.md` importa su `AGENTS.md`: pide leer ese archivo si sus reglas no están en el contexto.

**Al editar**, una nota para Claude, sin bloquear, cuando la edición:

- quita la referencia de un par enlazado;
- añade una regla al archivo que solo referencia (ahí caben únicamente las líneas de esa herramienta);
- deja reglas en los dos archivos.

El tope de tokens y el bloqueo de escrituras por shell no cambian. Una línea que solo contiene `@ruta` deja de contar como regla para el filtro.

**`sync`** convierte: si los dos textos son iguales, escribe la referencia; si difieren, muestra las diferencias y pregunta; si solo hay uno, crea el otro. Con `main_file` = `CLAUDE.md`, `AGENTS.md` lleva además una frase que pide leer `CLAUDE.md`, para las herramientas que no expanden la referencia, y la skill dice cuáles son.

### Reglas verificables

Definición: **una regla es verificable si alguien que lea el diff o la sesión puede responder sí o no a «¿se cumplió?»**.

Cuatro notas nuevas sobre reglas en `keep`, en inglés y español. Cada una nombra el término y pide un dato:

| Nota | Detecta | Se calla cuando | Pide |
| --- | --- | --- | --- |
| `no-measure` | Un adjetivo como único criterio: «keep functions small» | hay código, ruta, número, identificador, tecnología, cita o ejemplo | un límite, un comando o un ejemplo |
| `open-effort` | Esfuerzo sin final: «test thoroughly», «be careful» | hay código, número o «once» | qué comando, sobre qué y cuándo se acaba |
| `no-signal` | Algo que el modelo no puede medir: tiempo propio, tokens, contexto, confianza, memoria entre sesiones | nunca por el ancla | un hecho observable, o un hook |
| `needs-enforcement` | Parar, no seguir, pedir permiso | nunca por el ancla | un permiso, un hook o la CI; la línea se queda como explicación |

Sustituyen a `no-anchor`, que salta en el 25,1 % de las reglas de los corpus, y a `absolute-no-reason`, porque los estudios no respaldan exigir un motivo. Las notas informan y nunca interrumpen, tampoco con `gate` = `ask`.

La skill, al añadir una regla, escribe para sí un caso que la cumple y otro que la incumple. Si no puede, o la regla trae una de esas notas, pide al usuario el dato que falta; no inventa límites. Si nadie puede responder, escribe la regla como se dio y termina con la pregunta. En `audit` hace lo mismo con un máximo de 10 reglas.

### Compatibilidad

Versión 3.0.0. Un par idéntico de la 2.x sigue funcionando y se avisa hasta que el usuario ejecute `sync`. Quien tenía `parity` apagado pone `main_file` en `off`.

## Decisiones tomadas por mí

- `needs-enforcement` no sugiere borrar la regla: escrita, la prohibición bajó las infracciones de 87-94 a 0-13 de cada 100 en un estudio.
- Las evasivas («if possible», «when appropriate») quedan fuera: precisión medida de 4 claras en 14.
- `hooks/parity.ts` se divide en `session-start.ts` y `post-tool.ts`, y las funciones del par pasan a `pair.ts`.
- Los GIF de `assets/motion/` muestran la copia y el README ya no los usa: se quedan, marcados como de la 2.x. Las escenas del README sí se corrigen.

## Qué se mide

Los evals existentes con los graders adaptados, más tres casos: conversión de un par idéntico, regla vaga y sesión en subdirectorio. De las notas, cuántas saltan en los dos corpus y cuántas son correctas según mi lectura, dicho como medición de desarrollo y no ciega.
