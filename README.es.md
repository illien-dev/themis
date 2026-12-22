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

<p align="center"><a href="#lo-que-obtienes">Lo que obtienes</a> · <a href="#agentsmd-vs-claudemd">AGENTS.md vs CLAUDE.md</a> · <a href="#cómo-funciona">Cómo funciona</a> · <a href="#instalación">Instalación</a> · <a href="#úsalo-buenas-prácticas-de-claudemd-aplicadas">Úsalo</a> · <a href="#preguntas">Preguntas</a> · <a href="#límites">Límites</a></p>

---

**themis es un Claude Code plugin.** Resuelve por ti el dilema AGENTS.md vs CLAUDE.md: Claude Code lee un archivo, y Codex, Cursor, GitHub Copilot y otros agentes leen el otro. Con themis escribes las reglas en un archivo y el otro apunta a él. El archivo sigue siendo corto y cada regla nueva se revisa antes de entrar.

Es para quien trabaja con más de un agente de código y quiere que todos sigan las mismas reglas. Cada línea de ese archivo se lee al empezar cada sesión, así que un archivo más corto también gasta menos tokens.

## Lo que obtienes

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/es/readme/features-dark.svg">
  <img src="assets/es/readme/features-light.svg" alt="Un archivo AGENTS.md con cuatro partes que se iluminan por turnos: un medidor en 1840 de 2500 tokens, la regla Handlers pequeños con la pregunta cuánto, un aviso de que CLAUDE.md también tiene reglas y el comando /themis:themis audit. Una tarjeta nombra cada una: tope de tamaño, filtro de reglas, un texto, un comando." width="100%">
</picture></p>

- **Un tope de tamaño.** Si una edición llevaría un archivo de reglas por encima de unos 2500 tokens, se detiene y Claude recibe la indicación de acortarla.
- **Un filtro de reglas.** Se marca la regla nueva que repite lo que el proyecto ya muestra, o que dice algo genérico como «escribe código limpio». Si nadie podría decir si una regla se cumplió, como «handlers pequeños», Claude te pregunta lo que falta: ¿cuánto es pequeño?
- **Un solo texto.** Un archivo guarda las reglas y el otro solo apunta a él. Si los dos tienen reglas, themis lo dice y te pregunta qué texto vale. Nunca elige por ti.
- **Un solo comando.** `/themis:themis` escribe el archivo a partir de tu proyecto, lo poda o convierte dos archivos en un solo texto.

## AGENTS.md vs CLAUDE.md

Los agentes de código leen sus instrucciones de un archivo Markdown en tu repositorio, y no se ponen de acuerdo en su nombre. ¿CLAUDE.md para qué sirve? Es el archivo que lee Claude Code. ¿Y AGENTS.md qué es? El mismo tipo de archivo, con el nombre que usan los demás.

| Archivo | Lo lee | Qué hace themis |
|---|---|---|
| `AGENTS.md` | Codex, Cursor, GitHub Copilot y otros | Guarda las reglas, por debajo del tope |
| `CLAUDE.md` | Claude Code | Una línea, `@AGENTS.md`: Claude Code pone las reglas en su lugar |

Así las reglas se escriben una sola vez. También puedes guardarlas en `CLAUDE.md`, pero Codex, Kimi, opencode y otros no siguen la referencia y se quedarían sin reglas. En [docs/hooks.md](docs/hooks.md#one-text-and-a-reference) está lo que hace cada herramienta.

## Cómo funciona

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/es/readme/cap-dark.svg">
  <img src="assets/es/readme/cap-light.svg" alt="Cuatro líneas nuevas llevarían AGENTS.md a unos 2760 tokens, por encima del tope de 2500, y la edición se deniega. Tres líneas se fusionan en una, los pasos de release pasan a docs/release.md y la edición entra con unos 2470 tokens." width="100%">
</picture></p>

themis funciona con hooks de Claude Code: pequeños programas que se ejecutan al empezar una sesión y cuando Claude toca un archivo.

1. Claude empieza a editar `CLAUDE.md` o `AGENTS.md`.
2. themis mide el resultado. Si el archivo pasaría del tope, la edición vuelve: Claude fusiona líneas que dicen lo mismo, o lleva un procedimiento largo a un documento y deja un enlace.
3. Se revisan las reglas nuevas. Claude te dice qué se marcó y por qué, y te pregunta lo que le falta a una regla vaga.
4. La edición entra en el archivo que guarda las reglas. El otro no necesita ningún cambio.

Cada sesión nueva empieza revisando ambos archivos. El detalle completo está en [docs/hooks.md](docs/hooks.md).

## Instalación

En Claude Code:

```text
/plugin marketplace add illien-dev/themis
/plugin install themis@themis
```

> [!IMPORTANT]
> themis necesita Node.js 18 o posterior en tu `PATH`. No se compila nada al instalar.

Después ejecuta `/themis:themis` una vez en cada repositorio. Escribe los dos archivos, o revisa los que ya tienes. Si solo tienes uno de los dos, o dos copias de una versión anterior, ejecuta `/themis:themis sync`.

<details><summary><b>Actualizaciones</b></summary>

Ejecuta `/plugin marketplace update themis` y luego `/plugin update themis@themis`. La actualización automática viene apagada en los marketplaces de terceros (puedes activarla en `/plugin`).

</details>

## Úsalo: buenas prácticas de CLAUDE.md, aplicadas

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/es/readme/audit-dark.svg">
  <img src="assets/es/readme/audit-light.svg" alt="En Claude Code se escribe /themis:themis audit. Cada regla de AGENTS.md recibe un veredicto: cut, cut, rewrite, move, keep. Una tarjeta pregunta si aplicar los cambios, se pulsa Sí, las reglas cortadas y movidas quedan tachadas, NUNCA te saltes los tests pasa a No te saltes los tests y la tarjeta dice 4 cambios aplicados." width="100%">
</picture></p>

Escribe `/themis:themis audit` y cada regla recibe un veredicto: mantener, cortar, llevar a un documento o reescribir. Nada cambia hasta que dices que sí. `/themis:themis init` escribe un archivo nuevo a partir de tu proyecto, y `/themis:themis sync` deja un solo texto y una referencia.

La skill sigue las buenas prácticas habituales de CLAUDE.md: conserva los comandos que nadie adivinaría, las convenciones que se apartan de lo normal y las trampas conocidas. Corta las descripciones generales, lo que el código ya muestra y los consejos genéricos. Cada modo y cada ajuste están en [docs/options.md](docs/options.md).

## Preguntas

<details><summary><b>¿Funciona?</b></summary>

En sesiones de Claude Code con tres ejecuciones por caso, según [RESULTS.md](RESULTS.md):

| Caso | Sin themis | Con themis |
|---|---:|---:|
| `init` escribe un archivo corto con las trampas reales | 0/3 | 3/3 |
| `audit` poda un archivo largo y corrige comandos viejos | 0/3 | 3/3 |
| Una adición cerca del tope se queda por debajo | 0/3 | 3/3 |

</details>

<details><summary><b>¿Se cargan las reglas dos veces?</b></summary>

No. Claude Code lee `CLAUDE.md`, encuentra `@AGENTS.md` y carga ese texto una sola vez.

</details>

<details><summary><b>¿Por qué no un enlace simbólico de CLAUDE.md a AGENTS.md?</b></summary>

Funciona, y themis lo deja como está. La referencia hace lo mismo sin lo que exige un enlace en Windows, y Claude Code la recomienda ahí. Además deja sitio para líneas que solo debe leer Claude Code.

</details>

<details><summary><b>¿Y si edito un archivo en mi editor?</b></summary>

Nada te lo impide. Edita el que guarda las reglas y no hay nada más que hacer. Si los dos acaban con reglas, themis avisa al empezar la siguiente sesión.

</details>

<details><summary><b>¿También gestiona las reglas de Cursor?</b></summary>

No. themis gestiona solo `CLAUDE.md`, `AGENTS.md` y `CLAUDE.local.md`, y no toca `.cursor/rules`. Cursor lee `AGENTS.md`, así que igualmente recibe el mismo texto.

</details>

<details><summary><b>¿Puedo cambiar el tope, o compilarlo yo?</b></summary>

El tope, el archivo que guarda las reglas y el filtro de reglas son ajustes, descritos en [docs/options.md](docs/options.md). Cómo compilar y probar themis está en [docs/development.md](docs/development.md).

</details>

## Límites

- **El filtro de reglas lee proyectos Node.** Busca pruebas en `package.json` (en otros repositorios no las encuentra y conserva la regla). El tope y la copia funcionan en cualquier repositorio.
- **Se le escapan muchas reglas redundantes.** Detecta una de cada cinco, y lo que marca suele ser correcto.
- **Inglés y español.** Sus listas de frases cubren esos dos idiomas.
- **Solo se detienen las ediciones de Claude.** Los cambios desde tu editor o desde git solo se avisan cuando ya ocurrieron.

La lista completa, con las mediciones, está en [docs/gate.md](docs/gate.md#limits).

## Licencia

MIT, ver [LICENSE](LICENSE). El logo y los archivos de marca están en [assets/brand/](assets/brand/README.md).
