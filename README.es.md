<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/es/hero-dark.svg">
    <img src="assets/es/hero-light.svg" alt="En una sesión de Claude Code, Claude añade la línea npm run check first a AGENTS.md. themis la revisa: 1840 de 2500 tokens, regla keep, un solo texto. La línea entra en AGENTS.md, y CLAUDE.md es una sola línea, @AGENTS.md, así que todos los agentes leen el mismo texto." width="100%">
  </picture>
</p>

<p align="center"><a href="README.md">English</a> · <b>Español</b></p>

<h1 align="center">themis: sincroniza CLAUDE.md y AGENTS.md para todos tus agentes de código</h1>

<p align="center"><b>Un archivo de reglas corto que Claude Code, Codex, Cursor y Copilot leen igual.</b></p>

<p align="center">
  <img alt="Plugin de Claude Code" src="https://img.shields.io/badge/Claude_Code-plugin-127C6E">
  <img alt="Versión 3.0.0" src="https://img.shields.io/badge/version-3.0.0-127C6E">
  <img alt="Node.js 18 o posterior" src="https://img.shields.io/badge/node-%E2%89%A518-127C6E">
  <img alt="Licencia MIT" src="https://img.shields.io/badge/license-MIT-127C6E">
</p>

<p align="center"><a href="#lo-que-obtienes">Lo que obtienes</a> · <a href="#agentsmd-vs-claudemd">AGENTS.md vs CLAUDE.md</a> · <a href="#de-una-regla-vaga-a-una-clara">Reglas claras</a> · <a href="#cómo-funciona">Cómo funciona</a> · <a href="#instalación">Instalación</a> · <a href="#úsalo-buenas-prácticas-de-claudemd-aplicadas">Úsalo</a> · <a href="#preguntas">Preguntas</a> · <a href="#límites">Límites</a></p>

---

**themis es un Claude Code plugin.** Resuelve por ti el dilema AGENTS.md vs CLAUDE.md: Claude Code lee `CLAUDE.md`, y Codex, Cursor, GitHub Copilot y otros agentes leen `AGENTS.md`. Con themis escribes las reglas en un archivo y el otro apunta a él. El archivo sigue siendo corto, y una regla demasiado vaga para cumplirla recibe una pregunta.

Es para quien trabaja con más de un agente de código y quiere que todos sigan las mismas reglas. Cada línea de ese archivo se lee al empezar cada sesión, así que un archivo más corto también gasta menos tokens.

## Lo que obtienes

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/es/readme/features-dark.svg">
  <img src="assets/es/readme/features-light.svg" alt="Un archivo AGENTS.md con cuatro partes que se iluminan por turnos: un medidor en 1840 de 2500 tokens, la regla Handlers pequeños con la pregunta cuánto, un aviso de que CLAUDE.md tiene otras reglas con la pregunta cuál, y el comando /themis:themis audit. Una tarjeta nombra cada una: tope de tamaño, filtro de reglas, dos archivos, un comando." width="100%">
</picture></p>

- **Un tope de tamaño.** Si una edición llevaría un archivo de reglas por encima de unos 2500 tokens (unos 9000 caracteres), se detiene y Claude recibe la indicación de acortarla.
- **Un filtro de reglas.** themis avisa a Claude cuando una regla nueva repite lo que el proyecto ya muestra, dice algo genérico como «escribe código limpio» o nadie podría comprobarla. No las detecta todas ([Límites](#límites)).
- **Un control de los dos archivos.** themis te avisa cuando `CLAUDE.md` y `AGENTS.md` tienen reglas a la vez, y te pregunta qué texto vale. Nunca elige por ti.
- **Un solo comando.** En un proyecto nuevo `/themis:themis` escribe los dos archivos. Con `audit` quita las reglas que no aportan nada, y con `sync` deja las reglas en un archivo y la referencia en el otro.

## AGENTS.md vs CLAUDE.md

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/es/readme/readers-dark.svg">
  <img src="assets/es/readme/readers-light.svg" alt="AGENTS.md guarda tres reglas. Una página sale por dos caminos: uno pasa por CLAUDE.md, cuya única línea es @AGENTS.md, y llega a Claude Code. El otro va directo a los demás agentes. Los dos acaban con las mismas reglas." width="100%">
</picture></p>

Los agentes de código leen sus instrucciones de un archivo Markdown en tu repositorio, y no se ponen de acuerdo en su nombre. ¿CLAUDE.md para qué sirve? Es el archivo que lee Claude Code. ¿Y AGENTS.md qué es? El mismo tipo de archivo, con el nombre que usan los demás.

| Archivo | Lo lee | Qué hace themis |
|---|---|---|
| `AGENTS.md` | Codex, Cursor, GitHub Copilot y otros | Guarda las reglas, por debajo del tope |
| `CLAUDE.md` | Claude Code | Una línea, `@AGENTS.md`: Claude Code pone las reglas en su lugar |

Así las reglas se escriben una sola vez. Déjalas en `AGENTS.md` si alguien usa otro agente, porque Codex y varios más no siguen una referencia. Si todos usan Claude Code, pueden estar en `CLAUDE.md` (ajuste `main_file`). En [docs/hooks.md](docs/hooks.md#one-text-and-a-reference) está lo que hace cada herramienta.

## De una regla vaga a una clara

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/es/readme/clear-dark.svg">
  <img src="assets/es/readme/clear-light.svg" alt="En Claude Code alguien pide la regla Handlers de la API pequeños. themis marca la palabra pequeños con la nota no-measure, Claude pregunta cuánto es pequeño, la respuesta es 40 líneas como máximo, en src/api/, y AGENTS.md recibe la regla Handlers de src/api/: como máximo 40 líneas cada uno." width="100%">
</picture></p>

Una regla sirve cuando cualquiera puede decir si se cumplió. Con «handlers de la API pequeños» nadie puede, y el agente tiene que adivinar qué querías decir.

themis deja una nota (`no-measure` significa que la regla no da un límite) y Claude te pide el dato que falta, antes de escribir la regla o justo después. Tu respuesta entra en la regla. Sin respuesta, la regla se queda como la escribiste, y Claude no se inventa un límite. Las notas nunca bloquean una edición ([lista completa](docs/gate.md)).

La conversación resume y traduce las sesiones de prueba de [RESULTS.md](RESULTS.md). Claude Opus 5.5, el modelo que usamos, también preguntó sin themis. En themis la pregunta es uno de los pasos fijos, y la regla va al archivo que leen todos los agentes.

## Cómo funciona

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/es/readme/cap-dark.svg">
  <img src="assets/es/readme/cap-light.svg" alt="Cuatro líneas nuevas llevarían AGENTS.md a unos 2760 tokens, por encima del tope de 2500, y la edición se deniega. Tres líneas se fusionan en una, los pasos de release pasan a docs/release.md y la edición entra con unos 2470 tokens." width="100%">
</picture></p>

themis funciona con hooks de Claude Code: pequeños programas que se ejecutan al empezar una sesión y cuando Claude toca un archivo. También trae una skill: instrucciones que Claude lee antes de editar un archivo de reglas, para que una regla vaga pueda recibir antes su pregunta. La imagen muestra el paso 2.

1. Claude empieza a editar `CLAUDE.md` o `AGENTS.md`.
2. themis mide el resultado, con los archivos que traen sus líneas `@`. Si pasa del tope, la edición se deniega: Claude fusiona líneas que dicen lo mismo, o lleva un procedimiento largo a un documento y deja un enlace.
3. Se revisan las reglas nuevas. Claude te dice qué se marcó y por qué, y te pregunta lo que le falta a una regla vaga. La edición sigue adelante.
4. La edición entra. Si puso una regla en el archivo de la referencia, themis le recuerda a Claude que las reglas para todos los agentes van en el otro.

Cada sesión nueva empieza revisando ambos archivos. El detalle completo está en [docs/hooks.md](docs/hooks.md).

## Instalación

En Claude Code:

```text
/plugin marketplace add illien-dev/themis
/plugin install themis@themis
```

> [!IMPORTANT]
> themis necesita Node.js 18 o posterior en tu `PATH`. No se compila nada al instalar.

Después ejecuta `/themis:themis` una vez en cada repositorio. Decide qué hacer según lo que encuentra. Si no hay archivo de reglas, escribe los dos. Si hay dos con reglas, los convierte en un solo texto, y te pregunta antes si difieren. Si solo tienes uno, lo revisa, y `/themis:themis sync` añade el otro.

<details><summary><b>Actualizaciones</b></summary>

Ejecuta `/plugin marketplace update themis` y luego `/plugin update themis@themis`. La actualización automática viene apagada en los marketplaces de terceros (puedes activarla en `/plugin`).

</details>

## Úsalo: buenas prácticas de CLAUDE.md, aplicadas

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/es/readme/audit-dark.svg">
  <img src="assets/es/readme/audit-light.svg" alt="En Claude Code se escribe /themis:themis audit. Cinco reglas reciben un veredicto: Escribe código limpio, cut; Usa TypeScript y ESLint, cut; NUNCA te saltes los tests, rewrite; Nunca uses git push --force, move a un hook; npm run check antes de un PR, keep. Una tarjeta pregunta si aplicar los cambios, se pulsa Sí, las reglas cortadas y movidas quedan tachadas, NUNCA te saltes los tests pasa a No te saltes los tests y la tarjeta dice 4 cambios aplicados." width="100%">
</picture></p>

Escribe `/themis:themis audit` y cada regla recibe un veredicto: mantener (`keep`), cortar (`cut`), reescribir (`rewrite`) o llevar a un documento o a un hook (`move`). Un hook sirve para prohibiciones como «nunca uses `git push --force`»: detiene el comando, mientras que una regla solo puede pedirlo.

Una regla a gritos pierde las mayúsculas y conserva el sentido. Nada cambia hasta que dices que sí, y entonces Claude hace los cambios. `/themis:themis init` escribe un archivo nuevo a partir de tu proyecto, y `/themis:themis sync` deja un solo texto y una referencia.

themis sigue las buenas prácticas habituales de CLAUDE.md: conserva los comandos que nadie adivinaría, las convenciones que se apartan de lo normal y las trampas conocidas. Corta las descripciones generales, lo que el código ya muestra y los consejos genéricos. Cada modo y cada ajuste están en [docs/options.md](docs/options.md).

## Preguntas

<details><summary><b>¿Funciona?</b></summary>

Ejecutamos cada caso tres veces en Claude Code, y un script evaluó lo que dejó la sesión. Sin themis, la petición fue el `/init` propio de Claude Code o la misma tarea en palabras normales. Los detalles están en [RESULTS.md](RESULTS.md).

| Caso | Sin themis | Con themis |
|---|---:|---:|
| Un archivo nuevo es corto y tiene las trampas reales | 0/3 | 3/3 |
| Un archivo largo se poda y se corrigen sus comandos viejos | 0/3 | 3/3 |
| Una adición cerca del tope se queda por debajo | 0/3 | 3/3 |
| Una sesión abierta en una subcarpeta sigue las reglas tras la referencia | 0/3 | 3/3 |

</details>

<details><summary><b>¿Se cargan las reglas dos veces?</b></summary>

No. Claude Code lee `CLAUDE.md`, encuentra `@AGENTS.md` y carga ese texto una sola vez.

Hay un caso que necesita ayuda. En una sesión abierta en una subcarpeta, Claude Code no carga el texto hasta que apruebas la referencia, así que themis le dice a Claude que lea ese archivo.

</details>

<details><summary><b>¿Por qué no un enlace simbólico de CLAUDE.md a AGENTS.md?</b></summary>

Funciona, y themis lo deja como está. La referencia hace lo mismo, y en Windows un enlace exige permisos de administrador o el modo de desarrollador. Además puedes añadir bajo la referencia líneas que solo debe leer Claude Code, y themis las acepta.

</details>

<details><summary><b>¿Y si edito un archivo en mi editor?</b></summary>

Nada te lo impide. Edita el que guarda las reglas y no hay nada más que hacer. Si los dos acaban con reglas, themis avisa al empezar la siguiente sesión.

</details>

<details><summary><b>¿También gestiona las reglas de Cursor?</b></summary>

No. themis gestiona solo `CLAUDE.md`, `AGENTS.md` y `CLAUDE.local.md` (tus notas privadas de un proyecto), y no toca `.cursor/rules`. Cursor lee `AGENTS.md`, así que igualmente recibe el mismo texto.

</details>

<details><summary><b>¿Puedo cambiar el tope, o compilarlo yo?</b></summary>

El tope, el archivo que guarda las reglas y el filtro de reglas son ajustes, descritos en [docs/options.md](docs/options.md). Cómo compilar y probar themis está en [docs/development.md](docs/development.md).

</details>

## Límites

- **Las repeticiones, solo en proyectos Node.** Para saber si una regla repite lo que ya se ve, themis la compara con `package.json`; en otros proyectos la conserva. El tope, las notas sobre reglas vagas y la referencia funcionan en cualquier repositorio.
- **Se le escapan muchas reglas redundantes.** Detecta una de cada cinco, y lo que marca suele ser correcto. Las listas de palabras para reglas vagas también encuentran pocas, así que Claude revisa además cada regla nueva.
- **Reglas en inglés o español.** Las listas de frases solo cubren esos dos idiomas.
- **Solo se detienen las ediciones de Claude.** Los cambios desde tu editor o desde git solo se avisan cuando ya ocurrieron.

La lista completa, con las mediciones, está en [docs/gate.md](docs/gate.md#limits).

## Licencia

MIT, ver [LICENSE](LICENSE). El logo y los archivos de marca están en [assets/brand/](assets/brand/README.md).
