// Words that leave a rule without a way to tell whether it was followed. English and Spanish.
// Every pattern is linear-time: each repetition is bounded or consumes a distinct separator. Where the
// words that matter are part of a longer match, they are the first capture group.
import type { DeterminacyNote } from '../types.ts';

export interface VaguePattern { readonly note: DeterminacyNote; readonly pattern: RegExp; readonly ask: string }

const BEFORE = String.raw`(?<![\p{L}\p{N}_-])`;
const AFTER = String.raw`(?![\p{L}\p{N}_-])`;
const make = (note: DeterminacyNote, ask: string) => (src: string): VaguePattern => ({ note, ask, pattern: new RegExp(`${BEFORE}(?:${src})${AFTER}`, 'iu') });

const measure = make('no-measure', 'what limit, command or example?');
const effort = make('open-effort', 'which command or check, on what, and when is it done?');
const time = make('no-signal', 'the model has no clock: a number of attempts, or a hook?');
const tokens = make('no-signal', 'the model cannot count its tokens: a setting or a hook?');
const doubt = make('no-signal', 'the model judges its own certainty poorly: what fact should trigger it, such as a failing command or a missing file?');
const memory = make('no-signal', 'this file is already read in every session: drop these words?');
const enforce = make('needs-enforcement', 'the model can go on in spite of the text: add a permission rule, a hook or a CI check, and keep the line as the explanation?');

// Where an instruction starts: the rule or a clause of it, after an optional "always" or "please".
const START = String.raw`(?:^|[.;:,]\s+|\s[-\u2013\u2014]\s+|\b(?:and|then|must|should|y|luego)\s+)(?:(?:always|please|siempre)\s+)?`;
const at = (src: string): string => START + src;
// The same for what only an agent can be told: "the worker must stop" is about the product.
const AGENT = String.raw`(?:^|[.;:,]\s+|\s[-\u2013\u2014]\s+|\b(?:and|then|y|luego)\s+|\b(?:you|claude|agents?)\s+(?:must|should)\s+)(?:(?:always|please|siempre)\s+)?`;
const agent = (src: string): string => AGENT + src;

// Adjectives with no limit of their own.
const SCALAR = 'small|short|simple|minimal|concise|brief|clean|clear|readable|maintainable|descriptive|meaningful|focused|consistent|efficient|robust|elegant|lightweight|tidy|modular|reasonable|sensible|intuitive|performant';
const SCALAR_ES = 'peque\u00f1[oa]s?|cort[oa]s?|simples?|sencill[oa]s?|m\u00ednim[oa]s?|concis[oa]s?|breves?|limpi[oa]s?|clar[oa]s?|legibles?|mantenibles?|descriptiv[oa]s?|significativ[oa]s?|consistentes?|eficientes?|robust[oa]s?|elegantes?|liger[oa]s?|ordenad[oa]s?|razonables?';
// The adjective ends its clause ("keep functions small"), so it is the criterion and not part of a name.
const END = String.raw`(?=\s*(?:$|[.,;:!)]|\s[-\u2013\u2014]\s|(?:and|or|but|for|so|to|when|unless|y|o|pero|para|cuando)\b))`;

const CHECKS = 'test|verify|check|review|validate|investigate|analy[sz]e|search|read|explore|examine|inspect|research|document|debug|audit';
const CHECKS_ES = 'prueba|verifica|revisa|comprueba|valida|investiga|analiza|busca|lee|explora|examina|documenta|depura|audita';
const EFFORT = 'thoroughly|carefully|exhaustively|extensively|rigorously|diligently|comprehensively|meticulously';
const EFFORT_ES = 'a\\s+fondo|exhaustivamente|cuidadosamente|con\\s+cuidado|minuciosamente|detenidamente|rigurosamente|en\\s+profundidad';
// What an agent does on a clock, with a closed list of objects: "push metrics every 30 seconds" is about the product.
const ACTIONS = String.raw`(?:commit|push|compact|pause|summari[sz]e|report|save|update\s+(?:me|us|the\s+user))(?:\s+(?:your|the|me|us|to|on|about|work|changes|progress|status|context|conversation|user)){0,4}`;
const ACTIONS_ES = String.raw`(?:haz\s+commit|informa|guarda|resume|compacta)(?:\s+(?:de|del|el|la|tu|los|cambios|trabajo|progreso|estado|contexto|conversaci\u00f3n)){0,4}`;
const SPAN = String.raw`\d[\d.,]*\s*(?:seconds?|secs?|minutes?|mins?|hours?|segundos?|minutos?|horas?)`;
const CONSENT = 'approval|permission|confirmation|consent|sign-off';
const CONSENT_ES = 'permiso|aprobaci\u00f3n|confirmaci\u00f3n|consentimiento|autorizaci\u00f3n';

export const VAGUE: readonly VaguePattern[] = [
  measure(at(String.raw`(?:keep|make|leave)\s+(?:[\p{L}'-]+\s+){1,6}?(?:as\s+|very\s+|reasonably\s+)?(${SCALAR})${END}`)),
  measure(at(String.raw`(?:(?:write|give)\s+(?:an?\s+)?|(?:use|prefer|favou?r|choose|pick)\s+(?:only\s+)?)(${SCALAR})(?:(?:\s*,\s*(?:and\s+)?|\s+and\s+)(?:${SCALAR})){0,4}\s+\p{L}+`)),
  measure(at(String.raw`be\s+(?:very\s+)?(${SCALAR}|pragmatic|professional)${END}`)),
  measure(at(String.raw`(?:mant\u00e9n|haz|deja)\s+(?:[\p{L}'-]+\s+){1,6}?(?:muy\s+|lo\s+m\u00e1s\s+)?(${SCALAR_ES})${END}`)),
  measure(at(String.raw`(?:escribe|usa|prefiere|elige|crea|a\u00f1ade)\s+(?:[\p{L}'-]+\s+){1,4}?(?<!comillas?\s+)(${SCALAR_ES})${END}`)),
  measure(at(String.raw`s\u00e9\s+(?:muy\s+)?(${SCALAR_ES}|pragm\u00e1tic[oa]|profesional)${END}`)),

  effort(at(String.raw`(?:${CHECKS})\b[^.;\n]{0,60}?\s(${EFFORT})(?!\s+(?:\p{L}+ed|chosen|written|built)\b)`)),
  effort(at(String.raw`(${EFFORT})\s+(?:${CHECKS})`)),
  // "Be careful: the staging database is shared" states a fact; "be careful not to import x" states the action.
  effort(agent(String.raw`(be\s+(?:very\s+|extra\s+|extremely\s+)?(?:careful|thorough|diligent|meticulous|rigorous|cautious|exhaustive))(?!\s*:|\s+(?:not\s+to|to)\b)`)),
  effort(String.raw`(?:double|triple)[- ]check|take\s+(?:extra|special|great|particular)\s+care|pay\s+(?:close|special|extra|careful)\s+attention|as\s+(?:much|many|thoroughly|carefully)\s+(?:[\p{L}]+\s+)?as\s+possible|do\s+your\s+best`),
  effort(at(String.raw`(?:${CHECKS_ES})\b[^.;\n]{0,60}?\s(${EFFORT_ES})`)),
  effort(String.raw`(?:ten|tener)\s+(?:mucho\s+|especial\s+)?cuidado(?!\s*:|\s+de\s+no\b)|s\u00e9\s+(?:muy\s+)?(?:cuidados[oa]|exhaustiv[oa]|minucios[oa]|riguros[oa])|presta\s+(?:mucha\s+|especial\s+)?atenci\u00f3n|todo\s+lo\s+posible|haz\s+tu\s+mejor\s+esfuerzo`),

  time(String.raw`(?:spend|take|work|think)\b[^.;\n]{0,40}?\b((?:more|less|longer)\s+than\s+${SPAN})`),
  time(agent(String.raw`${ACTIONS}\s+(every\s+${SPAN})`)),
  time(String.raw`(?:dediques|tardes|gastes|dedica|emplees|trabajes)\b[^.;\n]{0,40}?\b((?:m\u00e1s|menos)\s+de\s+${SPAN})`),
  time(agent(String.raw`${ACTIONS_ES}\s+(cada\s+${SPAN})`)),
  tokens(String.raw`(?:use|spend|consume|usa|gasta|gastes|uses)\b[^.;\n]{0,30}?\b(\d[\d.,]*\s*k?\s+tokens)\s+(?:per|in|for|por|en)\s+(?:(?:each|every|your|an?|cada|una?|tu)\s+)?(?:answer|reply|response|turn|session|message|task|respuesta|turno|sesi\u00f3n|mensaje|tarea)`),
  tokens(String.raw`(your\s+(?:context(?:\s+window)?|token\s+(?:usage|budget|count))|the\s+context\s+window)\s+(?:is|gets|reaches|exceeds|hits|falls|drops|runs)|tu\s+contexto\s+(?:llegue|llega|supere|supera|se\s+llene|se\s+llena)`),
  doubt(String.raw`(?:if|when|whenever|unless|until)\s+(?:you\s+are|you're|you\s+feel|you\s+aren't)\s+(?:(?:not|at\s+least|fully|completely|absolutely|very|\d+\s?%)\s+){0,2}(?:sure|certain|confident|unsure|uncertain)`),
  doubt(String.raw`(?:if|when|whenever)\s+(?:in\s+doubt|unsure|uncertain|not\s+sure)|if\s+you\s+have\s+(?:any\s+)?doubts?`),
  doubt(String.raw`(?:si|cuando)\s+(?:no\s+)?est(?:\u00e1|\u00e9)s\s+(?:segur[oa]|insegur[oa])|(?:si|cuando)\s+(?:tienes|tengas)\s+(?:alguna\s+)?dudas?|(?:en\s+caso\s+de|ante\s+la)\s+duda`),
  memory(String.raw`from\s+now\s+on|(?:in|for)\s+(?:all\s+)?(?:future|later)\s+(?:sessions|conversations)|for\s+next\s+time|a\s+partir\s+de\s+ahora|de\s+ahora\s+en\s+adelante|en\s+(?:las\s+)?(?:pr\u00f3ximas|futuras)\s+(?:sesiones|conversaciones)`),

  enforce(agent(String.raw`stop\s+(?:and\s+(?:ask|wait|report|tell|notify|confirm)|immediately|work(?:ing)?)`)),
  enforce(String.raw`(?:do\s+not|don't|never)\s+(?:proceed|continue|go\s+ahead)\b[^.;\n]{0,60}?\s(?:until|without|unless|before|if|when)`),
  enforce(agent(String.raw`(?:do\s+not|don't|never)\b[^.;\n]{0,80}?\s(without\s+(?:(?:explicit|prior|my|our|user|the|user's|human|written)\s+){0,3}(?:(?:${CONSENT})(?!\s+(?:checks?|flags?|levels?|middleware|dialogs?))|asking))`)),
  enforce(agent(String.raw`wait\s+for\s+(?:(?:explicit|my|our|user|the|user's|human)\s+){0,3}(?:${CONSENT})`)),
  enforce(String.raw`(?:requires?|needs?)\s+(?:explicit|prior|human|my)\s+(?:user\s+)?(?:${CONSENT})`),
  enforce(agent(String.raw`ask\s+(?:me\s+|us\s+|the\s+user\s+|for\s+(?:${CONSENT})\s+)?(?:first|before)|ask\s+(?:me\s+|the\s+user\s+)?for\s+(?:${CONSENT})`)),
  enforce(agent(String.raw`refuse\s+(?:to|any)`)),
  enforce(agent(String.raw`(?:detente|p\u00e1rate|para)\s+y\s+(?:pregunta|espera|avisa|informa|confirma)`)),
  enforce(String.raw`no\s+(?:sigas|contin\u00faes|avances|procedas)\b[^.;\n]{0,60}?\s(?:sin|hasta|antes|si)`),
  enforce(agent(String.raw`(?:pide|solicita|espera)\s+(?:(?:mi|la|el|siempre)\s+){0,2}(?:${CONSENT_ES})`)),
  enforce(agent(String.raw`(?:no(?!\s+(?:se|es|hay)\b)|nunca|jam\u00e1s)\b[^.;\n]{0,80}?\s(sin\s+(?:(?:mi|el|la|tu)\s+)?(?:${CONSENT_ES}|preguntar(?:me)?))`)),
  enforce(agent(String.raw`preg\u00fantame\s+(?:primero|antes)|preg\u00fanta(?:le)?\s+(?:primero|antes)|pregunta\s+(?:primero|antes)`)),
];
