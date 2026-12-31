// The Spanish path of `onboard` for a person at a terminal: fewer questions, no jargon, and a plan
// they can read. Agents, scripts and `--accept-plan` never come here. It fills the same answers as the
// English path, so the plan, its id and the acceptance that applies it are the same ones.
import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

/** Spanish when the terminal says so; where it says nothing (Windows), when the system does. */
export function prefersSpanish(env = process.env, systemLocale = Intl.DateTimeFormat().resolvedOptions().locale) {
  const chosen = env.LC_ALL || env.LC_MESSAGES || env.LANG || '';
  const named = /^[a-z]{2}([_.-]|$)/i.test(chosen);
  return /^es([_.-]|$)/i.test(named ? chosen : systemLocale || '');
}

/** A terminal opens in the home folder. Installing there would equip everything the person owns. */
export function folderFor(cwd, home = homedir()) {
  return resolve(cwd) === resolve(home) ? join(home, 'company-brain') : cwd;
}

/** Moves to the project folder, creating it when the terminal was still in the home folder. */
export function enterFolder(say, { cwd = process.cwd(), home = homedir() } = {}) {
  const folder = folderFor(cwd, home);
  if (folder !== cwd) {
    if (!existsSync(folder)) mkdirSync(folder);
    process.chdir(folder);
  }
  say(`Carpeta: ${folder}\n`);
  return folder;
}

const COMMON_ASSISTANTS = [
  { key: 'claude', label: 'Claude Code' },
  { key: 'codex', label: 'Codex' },
  { key: 'cursor', label: 'Cursor' },
  { key: 'gemini', label: 'Gemini CLI' },
];

/** Fills what is missing in `raw`. Returns false when the person backs out. */
export async function askInSpanish(raw, { say, ask, select, selectAgents }) {
  const pick = async (field, question, options) => {
    if (!raw[field]) raw[field] = await select(question, options.map(([key, label]) => ({ key, label })));
    return Boolean(raw[field]);
  };
  say('Unas preguntas y te enseño lo que voy a instalar. No escribo nada hasta que digas que sí.\n');
  if (!await pick('technicalLevel', '¿Cómo prefieres que te hable?', [
    ['non-technical', 'Con palabras sencillas'],
    ['technical', 'Con términos técnicos, programo habitualmente'],
  ])) return false;
  if (!await pick('projectKind', '¿Para qué lo vas a usar?', [
    ['operations', 'Para mi empresa: clientes, procesos, documentos'],
    ['content', 'Para crear contenido'],
    ['research', 'Para investigar o reunir conocimiento'],
    ['software', 'Para una web o un programa'],
    ['mixed', 'Para varias de estas cosas'],
  ])) return false;
  while (!raw.goal) {
    raw.goal = await ask('¿Qué quieres conseguir? Escríbelo en una frase y pulsa Intro.\n> ');
  }
  if (['software', 'mixed'].includes(raw.projectKind)) {
    if (!await pick('softwareScope', '¿Cuánta programación habrá?', [
      ['small', 'Poca: una herramienta o cambios sencillos'],
      ['growing', 'Bastante: varias funciones relacionadas'],
      ['complex', 'Mucha: varios sistemas o equipos'],
    ])) return false;
    // Someone who does not program is not asked about branches; the plan shows the value used.
    if (raw.technicalLevel === 'non-technical') raw.workflow ||= 'main';
    if (!await pick('workflow', '¿Cómo entran los cambios de código?', [
      ['main', 'Directos a la rama principal'],
      ['branches', 'Con ramas y pull request'],
    ])) return false;
  }
  if (!raw.targets?.length) {
    const one = await select('¿Qué asistente usas?', [
      ...COMMON_ASSISTANTS,
      { key: 'other', label: 'Otro, o más de uno' },
    ]);
    if (one === null) return false;
    raw.targets = one === 'other' ? await selectAgents('Marca los que uses con la barra espaciadora.') : [one];
  }
  return Boolean(raw.targets?.length);
}

/** The plan in a few lines. The complete one is one key away, before accepting. */
export function planInSpanish(plan, { folder, labels }) {
  const skills = plan.decisions.filter((d) => d.state === 'selected' && d.kind === 'skill').length;
  const { record } = plan;
  return [
    '',
    'Esto es lo que voy a hacer:',
    `  · Preparar ${labels.join(' y ')} para: ${record.goal}`,
    `  · Instalar ${skills} capacidades en ${folder}`,
    '  · Crear 02-DOCS, donde se guardará lo que aprenda de ti, y 01-TOOLS, para conectar herramientas',
    '  · Dejar instrucciones y avisos automáticos en la configuración del asistente, solo para esta carpeta',
    ...(record.softwareScope ? [`  · Cambios de código: ${record.workflow === 'branches' ? 'con ramas y pull request' : 'directos a la rama principal'}`] : []),
    ...(record.knowledge === 'brain' ? [`  · Guardar el conocimiento en RSC Brain «${record.brain}» (${record.brainUrl})`] : []),
    ...(plan.replacesUserSkills?.length ? ['  ! Sustituye estas capacidades tuyas (guardo una copia en .rsc/backups):', ...plan.replacesUserSkills.map((p) => `      ${p}`)] : []),
    `  · Emojis: ${record.emoji === 'off' ? 'no' : 'sí'} (se cambia cuando quieras)`,
    '',
  ];
}

export const ACCEPT_ES = [
  { key: 'yes', label: 'Sí, instálalo' },
  { key: 'details', label: 'Enséñame antes la lista completa (en inglés)' },
  { key: 'no', label: 'No, salir sin instalar' },
];

/** What to do after a finished install. */
export function doneInSpanish({ folder, labels }) {
  return [
    '',
    '¡Listo! Company Brain está instalado.',
    '',
    `  1. Abre ${labels.join(' o ')} en esta carpeta: ${folder}`,
    '     Si ya lo tenías abierto, ciérralo y vuelve a abrirlo.',
    '  2. Escríbele: «Hazme preguntas para conocerme y guarda lo importante».',
    '',
  ];
}
